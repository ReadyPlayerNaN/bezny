import "@bezny/base/style.css";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  Icon,
} from "@bezny/base";
import { Info } from "lucide-react";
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
      <TooltipContent data-testid="panel">
        {"DetailedDescription".repeat(12)}
      </TooltipContent>
    </Tooltip>
    <Icon icon={Info} aria-label="Icon details" />
    <Tooltip
      open={
        new URLSearchParams(location.search).has("interactive")
          ? undefined
          : false
      }
    >
      <TooltipTrigger>Pinned trigger</TooltipTrigger>
      <TooltipContent container={root} data-testid="pinned" forceMount>
        Hidden pinned content
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>
);
