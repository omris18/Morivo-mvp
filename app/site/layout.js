import "./site.css";
import { pageMeta } from "../../lib/siteMeta";
export const metadata = pageMeta("home");
export default function SiteLayout({ children }) { return children; }
