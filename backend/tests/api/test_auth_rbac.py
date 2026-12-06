"""Automated tests for Phase 2 Authentication, RBAC, Users, and Roles."""

from __future__ import annotations

from fastapi.testclient import TestClient


def _login_admin(client: TestClient) -> dict:
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@medcore-hms.com", "password": "Admin@12345"},
    )
    assert resp.status_code == 200
    return resp.json()


def test_login_success_and_me(client: TestClient) -> None:
    tokens = _login_admin(client)
    assert tokens["token_type"] == "bearer"
    assert tokens["user"]["role_name"] == "super_admin"

    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "admin@medcore-hms.com"


def test_login_invalid_password(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@medcore-hms.com", "password": "WrongPassword!"},
    )
    assert resp.status_code == 401
    assert resp.json()["error"]["code"] == "UNAUTHORIZED"


def test_refresh_token_rotation_and_reuse_detection(client: TestClient) -> None:
    tokens = _login_admin(client)
    old_refresh = tokens["refresh_token"]

    # First refresh succeeds and issues a new pair
    refresh_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": old_refresh},
    )
    assert refresh_resp.status_code == 200
    new_refresh = refresh_resp.json()["refresh_token"]
    assert new_refresh != old_refresh

    # Replaying the old refresh token fails and revokes all sessions
    replay_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": old_refresh},
    )
    assert replay_resp.status_code == 401

    # Even the previously valid new_refresh is now revoked
    second_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": new_refresh},
    )
    assert second_resp.status_code == 401


def test_logout_revokes_refresh_token(client: TestClient) -> None:
    tokens = _login_admin(client)
    logout_resp = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": tokens["refresh_token"]},
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert logout_resp.status_code == 200

    refresh_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": tokens["refresh_token"]},
    )
    assert refresh_resp.status_code == 401


def test_roles_seeded_and_rbac_enforced(client: TestClient) -> None:
    admin_tokens = _login_admin(client)
    admin_headers = {"Authorization": f"Bearer {admin_tokens['access_token']}"}

    roles_resp = client.get("/api/v1/roles", headers=admin_headers)
    assert roles_resp.status_code == 200
    roles = roles_resp.json()
    assert len(roles) == 9
    doctor_role = next(r for r in roles if r["name"] == "doctor")

    # Create a doctor user
    create_resp = client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={
            "email": "dr.smith@medcore-hms.com",
            "full_name": "Dr. Alice Smith",
            "password": "Doctor@12345",
            "role_id": doctor_role["id"],
        },
    )
    assert create_resp.status_code == 201
    doctor_user = create_resp.json()

    # Doctor logs in
    doc_login = client.post(
        "/api/v1/auth/login",
        json={"email": "dr.smith@medcore-hms.com", "password": "Doctor@12345"},
    )
    assert doc_login.status_code == 200
    doc_headers = {"Authorization": f"Bearer {doc_login.json()['access_token']}"}

    # Doctor cannot list or create users (403 Forbidden)
    assert client.get("/api/v1/users", headers=doc_headers).status_code == 403
    assert (
        client.post(
            "/api/v1/users",
            headers=doc_headers,
            json={
                "email": "other@medcore-hms.com",
                "full_name": "Other User",
                "password": "Password@123",
                "role_id": doctor_role["id"],
            },
        ).status_code
        == 403
    )

    # Admin deactivates doctor
    deact_resp = client.post(
        f"/api/v1/users/{doctor_user['id']}/deactivate",
        headers=admin_headers,
    )
    assert deact_resp.status_code == 200
    assert deact_resp.json()["is_active"] is False

    # Deactivated doctor cannot log in
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "dr.smith@medcore-hms.com", "password": "Doctor@12345"},
        ).status_code
        == 401
    )

    # Admin cannot self-deactivate
    self_deact = client.post(
        f"/api/v1/users/{admin_tokens['user']['id']}/deactivate",
        headers=admin_headers,
    )
    assert self_deact.status_code == 400


def test_password_reset_workflow(client: TestClient) -> None:
    req_resp = client.post(
        "/api/v1/auth/password-reset/request",
        json={"email": "admin@medcore-hms.com"},
    )
    assert req_resp.status_code == 200
    reset_token = req_resp.json()["dev_reset_token"]
    assert reset_token

    confirm_resp = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": reset_token, "new_password": "NewAdmin@12345"},
    )
    assert confirm_resp.status_code == 200

    # Old password fails
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "admin@medcore-hms.com", "password": "Admin@12345"},
        ).status_code
        == 401
    )

    # New password succeeds
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "admin@medcore-hms.com", "password": "NewAdmin@12345"},
        ).status_code
        == 200
    )
