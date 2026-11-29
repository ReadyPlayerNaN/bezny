import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  CheckboxInput,
  ChoiceFilter,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  IconButton,
  Popover,
  PopoverArrow,
  PopoverContent,
  PopoverTrigger,
  RadioGroupInput,
  RadioInput,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  SelectableRow,
  Shell,
} from "@bezny/base";
import { Pin } from "lucide-react";
import { useState } from "react";
import { createRoot } from "react-dom/client";

import "@bezny/base/style.css";
import "./scroll-lock-browser.scss";

const menuLabels = Array.from(
  { length: 20 },
  (_, index) => `Action ${index + 1}`
);
const parameters = new URLSearchParams(location.search);
const persistModal = parameters.has("persistModal");
const longModalCopy = parameters.has("longModal")
  ? "DocumentIdentifier".repeat(18)
  : "";
const stressLabel = parameters.has("longMenu")
  ? "TranslatedIdentifier".repeat(12)
  : "";
const NestedMenu = ({ modal = true }: { modal?: boolean }) => (
  <ContextMenu modal={modal}>
    <ContextMenuTrigger asChild>
      <button type="button">{modal ? "Nested row" : "Modeless row"}</button>
    </ContextMenuTrigger>
    <ContextMenuContent className="scroll-lock-menu">
      {stressLabel && <ContextMenuItem>{stressLabel}</ContextMenuItem>}
      {menuLabels.map((label) => (
        <ContextMenuItem key={label}>{label}</ContextMenuItem>
      ))}
    </ContextMenuContent>
  </ContextMenu>
);
const ThemedContextMenuFixture = () => {
  const [explicitHost, setExplicitHost] = useState<HTMLDivElement | null>(null);
  const portal = parameters.get("contextTheme");
  return (
    <>
      <div
        className="bezny-light"
        id="context-explicit"
        ref={setExplicitHost}
      />
      <section
        className="bezny-dark"
        id="context-scope"
        dir={parameters.has("contextRtl") ? "rtl" : "ltr"}
      >
        <ContextMenu
          {...(parameters.has("contextLtrOverride") ? { dir: "ltr" } : {})}
        >
          <ContextMenuTrigger asChild>
            <button type="button">Themed row</button>
          </ContextMenuTrigger>
          <ContextMenuContent
            {...(portal === "body" ? { container: null } : {})}
            {...(portal === "explicit" ? { container: explicitHost } : {})}
          >
            <ContextMenuSub>
              <ContextMenuSubTrigger>More</ContextMenuSubTrigger>
              <ContextMenuSubContent>
                <ContextMenuItem>Nested action</ContextMenuItem>
              </ContextMenuSubContent>
            </ContextMenuSub>
          </ContextMenuContent>
        </ContextMenu>
      </section>
    </>
  );
};
const directionOptions = [
  { label: "First option", value: "first" },
  { label: "Second option", value: "second" },
  { label: "Third option", value: "third" },
];
const DirectionFixture = () => {
  const [choice, setChoice] = useState<string | null>("first");
  return (
    <>
      <RadioGroupInput
        aria-label="Document direction"
        defaultValue="first"
        loop={false}
      >
        <RadioInput aria-label="First option" value="first" />
        <RadioInput aria-label="Second option" value="second" />
      </RadioGroupInput>
      <section id="direction-island" dir="ltr">
        <RadioGroupInput
          aria-label="Island direction"
          defaultValue="first"
          loop={false}
        >
          <RadioInput aria-label="First option" value="first" />
          <RadioInput aria-label="Second option" value="second" />
        </RadioGroupInput>
        <ChoiceFilter
          label="Category"
          options={directionOptions}
          value={choice}
          onChange={setChoice}
        />
      </section>
    </>
  );
};
const NestedDialogFixture = () => (
  <Dialog>
    <DialogTrigger>Open outer</DialogTrigger>
    <DialogContent>
      <DialogTitle>Outer dialog</DialogTitle>
      <DialogDescription>Outer description</DialogDescription>
      <DialogClose>Close outer</DialogClose>
      <AlertDialog>
        <AlertDialogTrigger>Open inner</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>Inner dialog</AlertDialogTitle>
          <AlertDialogDescription>Inner description</AlertDialogDescription>
          <AlertDialogCancel>Close inner</AlertDialogCancel>
        </AlertDialogContent>
      </AlertDialog>
    </DialogContent>
  </Dialog>
);

const Fixture = () => {
  const [selected, setSelected] = useState(false);
  const [actions, setActions] = useState(0);
  const [collisionBoundary, setCollisionBoundary] =
    useState<HTMLDivElement | null>(null);
  const menuPlacement = collisionBoundary
    ? { collisionBoundary, collisionPadding: 4, container: collisionBoundary }
    : {};
  return (
    <>
      {parameters.has("menuBoundary") && (
        <div
          ref={setCollisionBoundary}
          id="menu-boundary"
          className="bezny-dark"
        />
      )}
      <header id="fixed-header">Fixed header</header>
      <div id="width-probe">Document width</div>
      <section id="triggers" aria-label="Controls">
        <SelectableRow
          selected={selected}
          selectLabel="Select fixture"
          groupLabel="Fixture row"
          selectionId="fixture-row"
          onSelect={() => setSelected((value) => !value)}
          menuItems={menuLabels.map((label) => ({
            key: label,
            label,
            onSelect: () => setActions((count) => count + 1),
          }))}
        >
          Row menu
        </SelectableRow>
        {parameters.has("buttonKeys") && (
          <Button
            asComponent="span"
            onClick={() => setActions((count) => count + 1)}
          >
            Polymorphic action
          </Button>
        )}
        <output aria-label="Completed actions">{actions}</output>
        <Dialog>
          <DialogTrigger>Open dialog</DialogTrigger>
          <DialogContent {...(persistModal && { forceMount: true })}>
            <DialogTitle>{longModalCopy || "Nested lock"}</DialogTitle>
            <DialogDescription>
              {longModalCopy || "Parent stays locked until the dialog closes."}
            </DialogDescription>
            <NestedMenu />
            <DialogClose>Close dialog</DialogClose>
          </DialogContent>
        </Dialog>
        {persistModal && (
          <AlertDialog>
            <AlertDialogTrigger>Open alert</AlertDialogTrigger>
            <AlertDialogContent forceMount>
              <AlertDialogTitle>
                {longModalCopy || "Confirm change"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {longModalCopy || "Review the change before applying it."}
              </AlertDialogDescription>
              <AlertDialogCancel>Cancel change</AlertDialogCancel>
            </AlertDialogContent>
          </AlertDialog>
        )}
        <NestedMenu modal={false} />
        <DropdownMenu
          dir={parameters.get("direction") === "rtl" ? "rtl" : "ltr"}
        >
          <DropdownMenuTrigger>Open dropdown</DropdownMenuTrigger>
          <DropdownMenuContent {...menuPlacement}>
            <DropdownMenuItem>
              {stressLabel || "Dropdown action"}
            </DropdownMenuItem>
            {parameters.has("menuSeparator") && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem>Second action</DropdownMenuItem>
              </>
            )}
            {parameters.has("longSubmenu") && (
              <>
                <DropdownMenuItem>
                  {"TranslatedMenuLabel".repeat(30)}
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>More actions</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent {...menuPlacement}>
                    <DropdownMenuItem
                      onSelect={() => setActions((count) => count + 1)}
                    >
                      Apply additional changes
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <Popover modal>
          <PopoverTrigger>Open popover</PopoverTrigger>
          <PopoverContent
            aria-label={
              parameters.has("longPopover") ? "Popover details" : undefined
            }
          >
            <button type="button">Popover action</button>
            {parameters.has("longPopover") && (
              <>
                <p>{"TranslatedPopoverDetails".repeat(150)}</p>
                <button type="button">Final action</button>
                <PopoverArrow data-testid="popover-arrow" />
              </>
            )}
          </PopoverContent>
        </Popover>
        <Select
          dir={parameters.get("direction") === "rtl" ? "rtl" : "ltr"}
          adaptive={false}
          {...(parameters.has("longSelect") && { defaultValue: "one" })}
        >
          <SelectTrigger aria-label="Choose item">
            <SelectValue placeholder="Choose item" />
          </SelectTrigger>
          <SelectContent
            position={parameters.has("itemAligned") ? "item-aligned" : "popper"}
          >
            <SelectItem value="one">
              {parameters.has("longSelect")
                ? "TranslatedChoice".repeat(16)
                : "First choice"}
            </SelectItem>
            <SelectItem value="two">Second choice</SelectItem>
          </SelectContent>
        </Select>
      </section>
      <section id="background-scroll" aria-label="Background scrolling">
        <div>Background content</div>
      </section>
      <div id="document-space" />
    </>
  );
};
const root = document.querySelector("#root");
if (!root) {
  throw new Error("Fixture root missing.");
}
const SeparatorFixture = () => (
  <>
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button type="button">Context actions</button>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem>First action</ContextMenuItem>
        <ContextMenuSeparator data-testid="context-separator" />
        <ContextMenuItem>Second action</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
    <Select adaptive={false} defaultValue="first">
      <SelectTrigger aria-label="Office">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectGroup>
          <SelectLabel>North</SelectLabel>
          <SelectItem value="first">First office</SelectItem>
        </SelectGroup>
        <SelectSeparator data-testid="select-separator" />
        <SelectGroup>
          <SelectLabel>South</SelectLabel>
          <SelectItem value="second">Second office</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  </>
);
const IconPressedFixture = () => {
  const [pressed, setPressed] = useState(false);
  return (
    <IconButton
      aria-label="Pin record"
      aria-pressed={pressed}
      icon={Pin}
      onClick={() => setPressed((value) => !value)}
    />
  );
};
const ShellFocusFixture = () => (
  <Shell
    navigation={
      <>
        <a href="#destination">Destination</a>
        <a href="#current" aria-current="page">
          Current destination
        </a>
      </>
    }
  >
    <button type="button">Main action</button>
  </Shell>
);
const InvalidCheckablesFixture = () => (
  <>
    <CheckboxInput aria-label="Valid checkbox" />
    <CheckboxInput aria-label="Invalid checkbox" aria-invalid="true" />
    <RadioGroupInput aria-label="Validation" defaultValue="invalid">
      <RadioInput aria-label="Valid radio" value="valid" />
      <RadioInput
        aria-label="Invalid radio"
        aria-invalid="true"
        value="invalid"
      />
    </RadioGroupInput>
  </>
);
const fixtures = [
  ["invalidCheckables", InvalidCheckablesFixture],
  ["shellDrawerFocus", ShellFocusFixture],
  ["iconPressed", IconPressedFixture],
  ["groupSeparators", SeparatorFixture],
  ["contextTheme", ThemedContextMenuFixture],
  ["nestedDialogs", NestedDialogFixture],
  ["radioDirection", DirectionFixture],
] as const;
const BrowserFixture =
  fixtures.find(([key]) => parameters.has(key))?.[1] ?? Fixture;
createRoot(root).render(<BrowserFixture />);
