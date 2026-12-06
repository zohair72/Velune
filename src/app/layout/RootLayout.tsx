import React from "react";
import { Outlet } from "react-router";
import { CauldronProvider } from "../components/CauldronContext";
import { AuthProvider } from "../../context/AuthContext";
import { RouteSeo } from "../../seo/RouteSeo";

export const RootLayout = () => {
  return (
    <AuthProvider>
      <RouteSeo />
      <CauldronProvider>
        <Outlet />
      </CauldronProvider>
    </AuthProvider>
  );
};
