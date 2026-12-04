import { Outlet } from "react-router-dom";
import { useLocation } from "react-router-dom";
import BottomNav from "./ui/BottomNav";
import ActionFAB from "./ActionFAB";

export default function Layout() {
  const { pathname } = useLocation();

  // Hide ActionFAB on specific routes
  const hideActionFab =
    ["/racion", "/measurements", "/settings"].includes(pathname) ||
    pathname.startsWith("/measurements/");

  return (
    <div className="min-h-screen bg-[#f7f6f0] mx-auto relative max-w-5xl">
      <main className="pb-20">
        <Outlet />
      </main>
      <BottomNav />
      {!hideActionFab && <ActionFAB />}
    </div>
  );
}
