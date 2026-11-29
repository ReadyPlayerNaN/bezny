import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@bezny/base";
import { useRef, useState } from "react";
import type { ComponentProps, ReactElement, RefObject } from "react";

import type { AdminCommand } from "./admin-entity-model.js";

export const useAdminActionExecution = () => {
  const [failed, setFailed] = useState(false);
  const execute = async (command: AdminCommand) => {
    setFailed(false);
    try {
      await command.execute();
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  };
  return { execute, failed };
};

export const AdminActionMenu = ({
  children,
  commands,
  dir,
  trigger,
  execute,
  ...content
}: Omit<
  ComponentProps<typeof DropdownMenuContent>,
  "children" | "onCloseAutoFocus"
> & {
  children: ReactElement;
  commands: readonly AdminCommand[];
  trigger: RefObject<HTMLButtonElement | null>;
  dir: NonNullable<ComponentProps<typeof DropdownMenu>["dir"]>;
  execute: (command: AdminCommand) => Promise<boolean>;
}) => {
  const pending = useRef<AdminCommand | null>(null);
  return (
    <DropdownMenu dir={dir}>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent
        {...content}
        onCloseAutoFocus={(event) => {
          const command = pending.current;
          pending.current = null;
          if (command) {
            // A command can open another overlay; establish its return target first.
            event.preventDefault();
            trigger.current?.focus();
            void execute(command);
          }
        }}
      >
        {commands.map((command) => (
          <DropdownMenuItem
            key={command.id}
            tone={command.destructive ? "critical" : "secondary"}
            onSelect={() => {
              pending.current = command;
            }}
          >
            {command.menuLabel ?? command.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
