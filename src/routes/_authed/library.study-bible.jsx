import { Navigate } from "react-router-dom";

// The Study Bible is now the main Bible page; keep old links working.
export default function StudyBibleRedirect() {
  return <Navigate to="/bible" replace />;
}