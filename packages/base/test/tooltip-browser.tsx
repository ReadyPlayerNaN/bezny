import "@bezny/base/style.css";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@bezny/base";
import { createRoot } from "react-dom/client";

const root = document.querySelector<HTMLElement>("#root");
if (!root) {
  throw new Error("Missing tooltip fixture root");
}
root.className = "bezny-dark";
root.dir =
  new URLSearchParams(location.search).get("dir") === "rtl" ? "rtl" : "ltr";
createRoot(root).render(
  <TooltipProvider>
    <Tooltip>
      <TooltipTrigger>Details</TooltipTrigger>
      <TooltipContent container={root} data-testid="panel">
        {"DetailedDescription".repeat(12)}
      </TooltipContent>
    </Tooltip>
    <Tooltip open={false}>
      <TooltipTrigger>Pinned trigger</TooltipTrigger>
      <TooltipContent container={root} data-testid="pinned" forceMount>
        Hidden pinned content
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>
);
