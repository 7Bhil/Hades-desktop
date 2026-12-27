import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../App";
import * as storage from "../storage/db";

const YEAR = new Date().getFullYear();

async function loadSample(user: ReturnType<typeof userEvent.setup>) {
  render(<App />);
  const button = await screen.findByRole("button", { name: /Charger le jeu d'essai/ });
  await user.click(button);
  await screen.findByText("Soldes significatifs de gestion");
}

async function goTo(user: ReturnType<typeof userEvent.setup>, label: string) {
  const nav = screen.getByRole("navigation", { name: "Navigation principale" });
  const button = Array.from(nav.querySelectorAll("button")).find(
    (item) => item.textContent?.trim() === label,
  );
  if (!button) throw new Error(`Écran introuvable dans la navigation : ${label}`);
  await user.click(button);
}

describe("Parcours desktop Hades", () => {
  it("affiche l'état vide puis charge le jeu d'essai et la cascade SYSCOHADA", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText(`L'exercice ${YEAR} attend ses premières écritures`)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: `Charger le jeu d'essai ${YEAR}` }));

    expect(await screen.findByText("Soldes significatifs de gestion")).toBeInTheDocument();
    expect(screen.getByText("2 205 000 XOF")).toBeInTheDocument();
    expect(screen.getByText(`Exercice ${YEAR} · 14 écritures au grand livre`)).toBeInTheDocument();
    expect(screen.getByText("Situation patrimoniale")).toBeInTheDocument();
    expect(screen.getAllByText("13 205 000 XOF").length).toBeGreaterThan(0);
  });

  it("clôture l'exercice depuis l'écran Clôture après confirmation", async () => {
    const user = userEvent.setup();
    await loadSample(user);
    await goTo(user, "Clôture");

    expect(await screen.findByText("Clôture de l'exercice")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Clôturer l'exercice/ }));

    expect(await screen.findByText("Confirmer la clôture définitive")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirmer la clôture" }));

    expect(await screen.findByText("Exercice clos avec succès")).toBeInTheDocument();
    expect(screen.getByText("Exercice clos et verrouillé")).toBeInTheDocument();
    expect(screen.getAllByText("2 205 000 XOF").length).toBeGreaterThan(0);
  });

  it("affiche les 10 documents et leur aperçu", async () => {
    const user = userEvent.setup();
    await loadSample(user);
    await goTo(user, "Documents");

    expect(await screen.findByText("Documents comptables")).toBeInTheDocument();
    expect(screen.getByText("01. Journal général")).toBeInTheDocument();
    expect(screen.getByText("05. Compte de résultat (SYSCOHADA)")).toBeInTheDocument();
    expect(screen.getByText("10. À-nouveaux (ouverture N+1)")).toBeInTheDocument();
    expect(screen.getAllByText("Après clôture")).toHaveLength(3);

    await user.click(screen.getByRole("button", { name: "01. Journal général" }));
    expect(await screen.findByRole("columnheader", { name: "Débit" })).toBeInTheDocument();
    expect(screen.getAllByText("OD-001").length).toBeGreaterThan(0);
  });

  it("importe un CSV valide et crée l'écriture dans le grand livre", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(`L'exercice ${YEAR} attend ses premières écritures`);
    await goTo(user, "Import Excel");

    const csv = [
      "date;journal;piece;libelle;compte;debit;credit",
      `${YEAR}-01-15;VTE;VTE-001;Vente marchandises;411;500000;0`,
      `${YEAR}-01-15;VTE;VTE-001;Vente marchandises;701;0;500000`,
    ].join("\n");
    const file = new File([csv], "operations.csv", { type: "text/csv" });
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("Champ fichier introuvable");

    await user.upload(input, file);
    expect(await screen.findByText("1 écriture(s) valide(s)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Importer 1 écriture\(s\) valide\(s\)/ }));
    await goTo(user, "Tableau de bord");

    expect(
      await screen.findByText(`Exercice ${YEAR} · 1 écriture au grand livre`),
    ).toBeInTheDocument();
    expect(screen.getByText("Soldes significatifs de gestion")).toBeInTheDocument();
  });

  it("enregistre les paramètres dans le stockage local et affiche l'état synchronisation vide", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(`L'exercice ${YEAR} attend ses premières écritures`);

    await goTo(user, "Paramètres");
    const nameInput = screen.getByLabelText("Raison sociale");
    await user.clear(nameInput);
    await user.type(nameInput, "Société Test");
    await user.click(screen.getByRole("button", { name: /Enregistrer/ }));

    expect(await screen.findByText("Enregistré")).toBeInTheDocument();
    const stored = JSON.parse(
      window.localStorage.getItem("hades.desktop.settings.v1") ?? "{}",
    ) as { companyName?: string };
    expect(stored.companyName).toBe("Société Test");

    await goTo(user, "Synchronisation");
    expect(
      await screen.findByText("Aucune opération en attente dans la file"),
    ).toBeInTheDocument();
    expect(screen.getByText("Mode navigateur (mémoire)")).toBeInTheDocument();
  });

  it("affiche l'état d'erreur avec réessai quand la file de synchronisation échoue", async () => {
    const user = userEvent.setup();
    const spy = vi
      .spyOn(storage, "loadSyncQueue")
      .mockRejectedValueOnce(new Error("Disque indisponible"));
    render(<App />);
    await screen.findByText(`L'exercice ${YEAR} attend ses premières écritures`);
    await goTo(user, "Synchronisation");

    expect(await screen.findByText("Une erreur est survenue")).toBeInTheDocument();
    expect(screen.getByText("Disque indisponible")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Réessayer/ }));
    expect(
      await screen.findByText("Aucune opération en attente dans la file"),
    ).toBeInTheDocument();
    spy.mockRestore();
  });
});
