# Desk Yantra

A self-hosted personal AI agent workspace with a React/TypeScript web UI, local multi-agent orchestration, scheduled routines, MCP integrations, and browser automation.

## Quick start (Arch Linux)

### Prerequisites
- **Node.js ≥ 24** (`node -v`)
- **pnpm 10.33.0**
- **Git**

Install system packages:

```bash
sudo pacman -S --needed git nodejs npm base-devel
sudo npm install -g pnpm@10.33.0
```

*(If Arch's `nodejs` package is older than v24, install Node 24 via `nvm`.)*

### 1. Clone and install

```bash
git clone https://github.com/megabytis/desk-yantra.git
cd desk-yantra/next
pnpm install
```

### 2. Build the frontend

```bash
NODE_OPTIONS=--max-old-space-size=4096 pnpm vite build
```

### 3. Run Desk Yantra

```bash
node --experimental-strip-types server/openmausbot.ts serve --port 8799 --data-dir ~/.openmausbot --lan
```

Open **`http://127.0.0.1:8799`** in your browser.

On first launch, connect an AI provider inside **Settings → AI**. Every new install gets a clean `~/.openmausbot/` data directory with no personal keys, chats, or databases from this repo.

---

## Optional: Run as a systemd service

Install the background service so Desk Yantra starts automatically on boot:

```bash
cd desk-yantra/next
node --experimental-strip-types server/openmausbot.ts service install
```

Common commands:

```bash
sudo systemctl status desk-yantra --no-pager
sudo systemctl restart desk-yantra
sudo journalctl -u desk-yantra -f
```

Arch packaging files are in [`packaging/arch/`](packaging/arch/).

---

## Updating

```bash
cd desk-yantra
git pull
cd next
pnpm install
NODE_OPTIONS=--max-old-space-size=4096 pnpm vite build
sudo systemctl restart desk-yantra
```

---

## Data & backups

All runtime state lives **outside** the repository in `~/.openmausbot/`:
- `bots.json` — assistant configurations
- `routines.json` — scheduled automations
- `export.db` / `job-hunt.db` — workspace SQLite databases (when created)
- Provider credentials, tokens, and session files

Deleting `next/node_modules` or `next/dist` does **not** delete your data. To restore dependencies after cleaning or zipping the repo:

```bash
cd desk-yantra/next && pnpm install
sudo systemctl restart desk-yantra
```

> **Note:** Never commit `~/.openmausbot/` or share it publicly — it contains private tokens and conversation history.

---

## Development

```bash
cd desk-yantra/next
pnpm dev              # Frontend dev server
pnpm typecheck        # TypeScript check
pnpm vitest run       # Unit & server tests
pnpm build            # Full typecheck + Vite build
```

---

## Repository layout

| Path | Description |
|---|---|
| `next/` | Active Desk Yantra app (Node server, React UI, MCP hosts, tests) |
| `mobile/` | Standalone Android companion app |
| `packaging/arch/` | Arch Linux `PKGBUILD`, desktop entry, and systemd unit |
| `docs/` | Architecture notes, security model, and design docs |
| `legacy/` | Previous Python/Docker workbench (archived reference) |
