import { useComposedRefs } from "@radix-ui/react-compose-refs";
import { Indicator, Item, Root } from "@radix-ui/react-radio-group";
import type { ComponentPropsWithRef } from "react";

import { useInheritedDirection } from "../layout/use-inherited-direction.js";

import styles from "./input.module.scss";

export type RadioGroupInputProps = Omit<
  ComponentPropsWithRef<typeof Root>,
  "asChild"
>;
export type RadioInputProps = Omit<
  ComponentPropsWithRef<typeof Item>,
  "asChild" | "children"
>;

export const RadioGroupInput = ({
  className,
  dir,
  ref,
  ...props
}: RadioGroupInputProps) => {
  const { direction, directionRef } = useInheritedDirection(dir);
  const composedRef = useComposedRefs(ref, directionRef);
  return (
    <Root
      {...props}
      dir={direction}
      ref={composedRef}
      className={[styles.radioGroup, className].filter(Boolean).join(" ")}
    />
  );
};

export const RadioInput = ({ className, ...props }: RadioInputProps) => (
  <Item
    {...props}
    className={[styles.checkable, styles.radio, className]
      .filter(Boolean)
      .join(" ")}
  >
    <Indicator className={styles.indicator}>
      <span className={styles.radioDot} />
    </Indicator>
  </Item>
);
