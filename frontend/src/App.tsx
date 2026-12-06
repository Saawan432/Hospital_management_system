import React from "react";
import { ToastContainer } from "@/components/common/ToastContainer";
import { AppRouter } from "@/routes/AppRouter";

export const App: React.FC = () => {
  return (
    <>
      <AppRouter />
      <ToastContainer />
    </>
  );
};

export default App;
