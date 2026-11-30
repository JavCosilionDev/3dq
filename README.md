[English](README.md) | [Español](README_es.md)

<p align="center">
  <img src="assets/images/imprematica-logo.png" width="120" alt="QMaticFDM"/>
</p>

# QMaticFDM

QMaticFDM is a fork of [3DQ](https://github.com/Migz93/3dq) maintained by [Impremática](https://imprematica.com), with its own modifications and customizations for 3D printing quotes, sales, and documents.

> **Based on 3DQ** · Original project: [Migz93/3dq](https://github.com/Migz93/3dq) · MIT License.

## Features

- **Quick Cost**: fast estimates with the essential inputs.
- **Step-by-step quote builder**: job details, filament with color and purge, hardware, printing, labour, and summary.
- **Quote history**: browse, edit, duplicate, and merge existing quotes.
- **Quote images**: multiple images per quote with one marked as the client-facing primary image.
- **Impremática PDF and PNG**: documents with folio, validated totals, and high-resolution image export.
- **Sales**: a quote can have multiple sales, with subtotal, tax, and bank reference for reconciliation.
- **Analytics**: weekly and monthly sales, filament usage, purge, payment methods, top models, and conversion.
- **Filaments, printers, and hardware**: catalogs with costs, depreciation, and usage.
- **Spoolman**: optional filament synchronization.
- **Settings and branding**: global costs, taxes, currency, brand, and document data.

## Requirements

- Node.js 20 or newer.
- Docker and Docker Compose for the production environment.
- Chrome, Chromium, or Edge to generate PDF and PNG files.

## Quick Start with Docker

The project uses `./config` as its persistent directory. It contains the SQLite database, images, and generated documents. Docker Compose mounts it at `/config`.

```bash
npm run docker:up
```

The application is available at http://localhost:6123

The container builds the React client and installs Chromium for document generation.

### Docker Compose

```yaml
services:
  3dq:
    build: .
    container_name: 3dq
    ports:
      - "6123:6123"
    volumes:
      - ./config:/config
    environment:
      CONFIG_DIR: /config
      PORT: 6123
      NODE_ENV: production
      PUPPETEER_EXECUTABLE_PATH: /usr/bin/chromium
    restart: unless-stopped
```

Useful commands:

```bash
npm run docker:up
npm run docker:logs
npm run docker:down
```

Do not run `npm run dev` at the same time as Docker. The development server uses port `6123` for Express and `3000` for React; Docker serves everything from `6123`.

## Documents

Exports use the canonical document stored in `quote_documents` and render it with Chromium. Chrome or Chromium is required:

- Windows: Chrome or Edge are detected automatically.
- Linux/Docker: set `PUPPETEER_EXECUTABLE_PATH` to the Chromium executable.

Generate a PDF from a JSON file:

```bash
npm run pdf:render -- tests/fixtures/pdf/IMP26-0034.json
```

Run the PDF regression tests:

```bash
npm run test:pdf
```

## Internationalization

- The interface and PDF/PNG documents have independent language settings, available in **Settings → Language**.
- English is the source language; Spanish (Mexico) translations are included.
- The selected interface language is saved with the application settings and restored on load.
- PDF/PNG exports use the document language selected in Settings, regardless of the interface language.

Translation workflow:

```bash
# Frontend resources live in client/src/i18n/locales/<lang>/<namespace>.json
# Add the key to both en and es JSON files, then validate and rebuild the client.
npm run i18n:check
npm run client-build
```

## Security

3DQ, the base project, was developed with the support of AI technologies. QMaticFDM inherits that code and adds its own modifications; the code is not guaranteed to be free of vulnerabilities. Recommended practices:

- **Local network**: run the application on the local network instead of exposing it directly to the internet.
- **VPN**: use a VPN if remote access is required.
- **Backups**: keep regular backups of the SQLite file in `config`.
- **Updates**: review security improvements regularly.

## Contributing

QMaticFDM is an open source project and contributions are welcome. You can help with code, testing, documentation, translations, or bug reports.

- Review the [QMaticFDM repository](https://github.com/JavCosilionDev/3dq).
- Open an issue to report bugs or propose improvements.
- Submit your changes through a pull request.

If your change is specific to QMaticFDM, describe it clearly so it can be integrated without affecting compatibility with the base project.

## License

MIT. QMaticFDM keeps the license and attribution of the original [3DQ](https://github.com/Migz93/3dq) project.
