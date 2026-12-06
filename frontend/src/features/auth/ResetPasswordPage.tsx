import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { confirmPasswordReset, requestPasswordReset } from "@/api/auth";
import { NormalizedApiError } from "@/api/client";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { useToastStore } from "@/hooks/useToast";

const requestSchema = z.object({
  email: z.string().email("Enter a valid email address."),
});

const confirmSchema = z.object({
  token: z.string().min(10, "Reset token is required."),
  newPassword: z.string().min(8, "New password must be at least 8 characters."),
});

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const addToast = useToastStore((s) => s.addToast);
  const [step, setStep] = useState<"request" | "confirm">("request");
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const requestForm = useForm<z.infer<typeof requestSchema>>({
    resolver: zodResolver(requestSchema),
  });

  const confirmForm = useForm<z.infer<typeof confirmSchema>>({
    resolver: zodResolver(confirmSchema),
  });

  const handleRequest = async (values: z.infer<typeof requestSchema>) => {
    setError(null);
    try {
      const res = await requestPasswordReset(values.email);
      addToast("info", res.message);
      if (res.dev_reset_token) {
        setDevToken(res.dev_reset_token);
        confirmForm.setValue("token", res.dev_reset_token);
      }
      setStep("confirm");
    } catch (err) {
      setError(
        err instanceof NormalizedApiError ? err.message : "Request failed."
      );
    }
  };

  const handleConfirm = async (values: z.infer<typeof confirmSchema>) => {
    setError(null);
    try {
      const res = await confirmPasswordReset(values.token, values.newPassword);
      addToast("success", res.message);
      navigate("/login");
    } catch (err) {
      setError(
        err instanceof NormalizedApiError ? err.message : "Reset failed."
      );
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-600 text-white">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Reset Your Password
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {step === "request"
              ? "Enter your account email to generate a reset token."
              : "Enter the reset token and choose a new password."}
          </p>
        </div>

        {error && (
          <div className="mt-4">
            <ErrorAlert title="Reset Error" message={error} />
          </div>
        )}

        {step === "request" ? (
          <form
            onSubmit={requestForm.handleSubmit(handleRequest)}
            className="mt-6 space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Email Address
              </label>
              <input
                type="email"
                {...requestForm.register("email")}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              />
              {requestForm.formState.errors.email && (
                <p className="mt-1 text-xs text-rose-600">
                  {requestForm.formState.errors.email.message}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={requestForm.formState.isSubmitting}
              className="w-full rounded-lg bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {requestForm.formState.isSubmitting
                ? "Submitting..."
                : "Request Reset Token"}
            </button>
          </form>
        ) : (
          <form
            onSubmit={confirmForm.handleSubmit(handleConfirm)}
            className="mt-6 space-y-4"
          >
            {devToken && (
              <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                <strong>Dev Reset Token:</strong>{" "}
                <code className="break-all">{devToken}</code>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Reset Token
              </label>
              <input
                type="text"
                {...confirmForm.register("token")}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-500 focus:outline-none"
              />
              {confirmForm.formState.errors.token && (
                <p className="mt-1 text-xs text-rose-600">
                  {confirmForm.formState.errors.token.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                New Password
              </label>
              <input
                type="password"
                {...confirmForm.register("newPassword")}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
              />
              {confirmForm.formState.errors.newPassword && (
                <p className="mt-1 text-xs text-rose-600">
                  {confirmForm.formState.errors.newPassword.message}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={confirmForm.formState.isSubmitting}
              className="w-full rounded-lg bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {confirmForm.formState.isSubmitting
                ? "Updating..."
                : "Confirm New Password"}
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link
            to="/login"
            className="text-xs font-medium text-sky-600 hover:text-sky-700"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
