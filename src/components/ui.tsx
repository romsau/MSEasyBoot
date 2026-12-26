import { useId, type ComponentProps, type ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import { PageLink } from "./PageLink";

const VARIANT_CLASS = {
  primary: "button--gradient button--large",
  secondary: "button--soft button--large",
};

type ButtonProps = Omit<ComponentProps<"button">, "children" | "className"> & {
  variant: "primary" | "secondary";
  mark?: ReactNode;
  children: ReactNode;
};

export function Button({ variant, mark, children, ...props }: ButtonProps) {
  return (
    <button type="button" className={`button ${VARIANT_CLASS[variant]}`} {...props}>
      {mark}
      <span className="button-text">{children}</span>
    </button>
  );
}

type ChipProps = Omit<ComponentProps<"button">, "className"> & {
  icon?: IconName;
  children: ReactNode;
};

export function Chip({ icon, children, ...props }: ChipProps) {
  return (
    <button type="button" className="button chip" {...props}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

type OptionsProps<Value extends string> = {
  label: string;
  options: readonly Value[];
  value: Value | null;
  labels?: Record<Value, string>;
  tooltips?: Record<Value, string>;
  onChange: (value: Value) => void;
};

export function Options<Value extends string>({
  label,
  options,
  value,
  labels,
  tooltips,
  onChange,
}: OptionsProps<Value>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={tooltips ? "linked-options linked-options--compact" : "linked-options"}
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          data-tooltip={tooltips?.[option]}
          onClick={() => {
            onChange(option);
          }}
        >
          <span className={option === value ? "gradient-text numeric" : "numeric"}>
            {labels?.[option] ?? option}
          </span>
        </button>
      ))}
    </div>
  );
}

type SystemChoiceProps = {
  title: string;
  version: string;
  note: string;
  refusal: string | null;
  link: { label: string; url: string };
  update: { label: string; tooltip: string; isChosen: boolean; onToggle: () => void } | null;
  isCopiedByHand: boolean;
  isRemoved: boolean;
  checked: boolean;
  onChange: () => void;
};

function rowClass(checked: boolean, disabled: boolean): string {
  return `choice-row gradient-ring${checked ? " is-chosen" : ""}${disabled ? " is-unavailable" : ""}`;
}

export function SystemChoice(props: SystemChoiceProps) {
  const { title, version, note, refusal, link, checked, onChange } = props;
  const { update, isCopiedByHand, isRemoved } = props;
  const versionId = useId();
  const noteId = useId();
  return (
    <label
      className={`${rowClass(checked, refusal !== null)}${isCopiedByHand ? " is-current" : ""}`}
    >
      <input
        type="checkbox"
        role="switch"
        aria-label={title}
        aria-describedby={refusal === null ? `${versionId} ${noteId}` : noteId}
        checked={checked}
        disabled={refusal !== null || isCopiedByHand}
        onChange={onChange}
      />
      <span className="choice-row-name">
        <span className="choice-label">{title}</span>
        <PageLink
          url={link.url}
          className="choice-row-link"
          data-tooltip={link.label}
          aria-label={`${title} : ${link.label}`}
        >
          <Icon name="external" />
        </PageLink>
      </span>
      {refusal === null ? (
        <span className="secondary-text numeric choice-row-details">
          <span id={versionId} className="choice-row-version">
            {version}
          </span>
          <span id={noteId} className={`choice-row-note${isRemoved ? " warning-text" : ""}`}>
            {update === null ? (
              note
            ) : (
              <Chip
                aria-label={`${title} : ${update.label}`}
                aria-pressed={update.isChosen}
                data-tooltip={update.tooltip}
                onClick={update.onToggle}
              >
                {update.label}
              </Chip>
            )}
          </span>
        </span>
      ) : (
        <span id={noteId} className="secondary-text">
          {refusal}
        </span>
      )}
      {isCopiedByHand ? (
        <span className="choice-row-check">
          <Icon name="check" />
        </span>
      ) : (
        <span className="switch" />
      )}
    </label>
  );
}

type CardChoiceProps = {
  title: string;
  details: string;
  action?: ReactNode | undefined;
  checked: boolean;
  disabled: boolean;
  onChange: () => void;
};

export function CardChoice(props: CardChoiceProps) {
  const { title, details, action, checked, disabled, onChange } = props;
  return (
    <label className={rowClass(checked, disabled)}>
      <input type="radio" name="card" checked={checked} disabled={disabled} onChange={onChange} />
      <span className="choice-label choice-row-title">{title}</span>
      <span className={`secondary-text numeric${disabled ? " warning-text" : ""}`}>{details}</span>
      {action}
      <span className="radio" />
    </label>
  );
}

type ChoicesProps = { label: string; exclusive?: boolean; children: ReactNode };

export function Choices({ label, exclusive = false, children }: ChoicesProps) {
  return (
    <div role={exclusive ? "radiogroup" : "group"} aria-label={label} className="choice-rows">
      {children}
    </div>
  );
}
