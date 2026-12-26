import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { show } from "../test/render";
import { Button, CardChoice, Chip, Choices, Options, SystemChoice } from "./ui";

const rowClasses = (element: HTMLElement) => element.closest("label")!.className.split(" ");

describe("Button et Chip", () => {
  it("n'agit pas tant qu'il est désactivé", async () => {
    const onClick = vi.fn();
    const { user, rerender } = show(
      <Button variant="primary" disabled onClick={onClick}>
        Aller
      </Button>,
    );
    await user.click(screen.getByRole("button", { name: "Aller" }));
    expect(onClick).not.toHaveBeenCalled();
    rerender(
      <Button variant="secondary" onClick={onClick}>
        Aller
      </Button>,
    );
    await user.click(screen.getByRole("button", { name: "Aller" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("garde son texte seul comme nom : l'icône est muette", async () => {
    const onClick = vi.fn();
    const { user } = show(
      <Chip icon="restart" onClick={onClick}>
        Détecter
      </Chip>,
    );
    await user.click(screen.getByRole("button", { name: "Détecter" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("Options", () => {
  it("ne marque aucune valeur tant que rien n'est choisi", () => {
    show(<Options label="Version" options={["a", "b"]} value={null} onChange={vi.fn()} />);
    const group = within(screen.getByRole("group", { name: "Version" }));
    expect(group.getAllByRole("button", { pressed: false })).toHaveLength(2);
  });
});

describe("Choices", () => {
  const card = { details: "41 Go libres", onChange: vi.fn() };

  it("n'offre qu'une carte à la fois, et jamais une carte refusée", async () => {
    const onChange = vi.fn();
    const { user } = show(
      <Choices label="Cartes" exclusive>
        <CardChoice {...card} title="A" checked disabled={false} />
        <CardChoice {...card} title="B" checked={false} disabled={false} onChange={onChange} />
        <CardChoice {...card} title="C" checked={false} disabled />
      </Choices>,
    );
    const radios = within(screen.getByRole("radiogroup", { name: "Cartes" })).getAllByRole("radio");
    expect(radios.map((radio) => rowClasses(radio).slice(2))).toEqual([
      ["is-chosen"],
      [],
      ["is-unavailable"],
    ]);
    await user.click(radios[2]!);
    expect(card.onChange).not.toHaveBeenCalled();
    await user.click(screen.getByText("B"));
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("présente les OS comme un groupe d'interrupteurs indépendants", () => {
    const system = {
      version: "0.5.2",
      refusal: null,
      note: "7 déc. 2026",
      update: null,
      isCopiedByHand: false,
      isRemoved: false,
      link: { label: "GitHub", url: "https://github.com/" },
      onChange: vi.fn(),
    };
    show(
      <Choices label="OS">
        <SystemChoice {...system} title="A" checked />
        <SystemChoice {...system} title="B" checked />
      </Choices>,
    );
    const group = within(screen.getByRole("group", { name: "OS" }));
    expect(group.getAllByRole("switch", { checked: true })).toHaveLength(2);
  });

  it("coche un OS copié à la main sans laisser le choisir", async () => {
    const onChange = vi.fn();
    const { user } = show(
      <SystemChoice
        title="A"
        version="0.5.2"
        note="Déjà présent"
        refusal={null}
        link={{ label: "GitHub", url: "https://github.com/" }}
        update={null}
        isCopiedByHand
        isRemoved={false}
        checked={false}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole("switch", { name: "A", description: "0.5.2 Déjà présent" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("choisit une mise à jour sans toucher à l'interrupteur", async () => {
    const onChange = vi.fn();
    const onToggle = vi.fn();
    const { user } = show(
      <SystemChoice
        title="A"
        version="1.0 Beta 17"
        note="Installé"
        refusal={null}
        link={{ label: "GitHub", url: "https://github.com/" }}
        update={{ label: "Mettre à jour", tooltip: "1.0 Beta 18", isChosen: false, onToggle }}
        isCopiedByHand={false}
        isRemoved={false}
        checked
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole("button", { name: "A : Mettre à jour", pressed: false }));
    expect(onToggle).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
  });
});
