# Thorp

> 每个项目是一座小 thorp，聚成你的领地

A desktop application to manage all your scattered Git projects in one place.

## Features

- **Project Dashboard** - View all your Git repositories in a card-based layout
- **Auto Git Status** - See current branch, last commit, and commit message at a glance
- **Dirty Detection** - Instantly spot projects with uncommitted changes (marked in orange)
- **Scan Directories** - Add a root folder and auto-discover all Git repos inside
- **Quick Open** - Open any project in your default IDE / file explorer
- **Custom Commands** - Configure and run project-specific commands (e.g. `npm run dev`)
- **Bilingual** - Supports Chinese and English UI

## Tech Stack

- **Electron** - Desktop application framework
- **Node.js** - Backend / main process
- **Vanilla JS** - Renderer (no framework)

## Getting Started

### Install dependencies

```bash
npm install
```

### Run in development

```bash
npm run dev
```

## Project Structure

```
thorp/
├── main.js           # Main process (window, IPC, git commands)
├── preload.js        # Secure bridge between main and renderer
├── src/
│   ├── index.html    # Main window UI
│   ├── preload.js    # Renderer-side preload
│   └── renderer/
│       ├── app.js    # Renderer logic
│       ├── main.js   # Tauri entry (not used in Electron build)
│       └── package.json
└── data/             # Auto-created on first run
    ├── projects.json # Saved project list
    └── settings.json # User preferences
```

## Usage

1. **添加目录** - Scan a folder for all Git repositories
2. **添加项目** - Add a single Git project manually
3. **刷新状态** - Re-scan all tracked projects for latest git info
4. **右键卡片** - Open in IDE / configure commands / remove project

## License

MIT
