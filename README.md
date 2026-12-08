# Philosophize This! transcript archive

Unofficial transcript scraper and a local archive of the
[Philosophize This!](https://www.philosophizethis.org/) podcast.

The repository includes the scraper and **245 downloaded transcripts
(episodes 001–245)**, so the archive can be read without running anything.

> This project is not affiliated with or endorsed by Philosophize This! or
> Stephen West.

## Requirements

- Node.js **20.18.1 or newer** (required by Cheerio)
- [pnpm](https://pnpm.io/)

## Install

```sh
pnpm install
```

## Usage

```sh
pnpm start
```

On startup the script:

1. reads the local catalog at `data/catalog.json`;
2. scans `data/transcripts/` for episode numbers already on disk;
3. crawls the site only when at least one episode is missing;
4. writes each missing transcript to `data/transcripts/`.

## Output

Each transcript is a plain text file named:

```text
[2013.6.6]-[001]-[Ionian Pre-Socratic Philosophy].txt
```

The file starts with a three-line header, followed by a blank line and the
transcript body:

```text
Episode #001 - Ionian Pre-Socratic Philosophy
2013-06-06
https://www.philosophizethis.org/transcript/episode-001-transcript

Hello, everyone. I’m Stephen West. And this is the Philosophize This! podcast.
...
```

`data/catalog.json` is the episode ledger: one `{ "id", "url" }` entry per
numbered episode.

## Commands

| Command       | Description                           |
| ------------- | ------------------------------------- |
| `pnpm start`  | Download missing transcripts          |
| `pnpm test`   | Run the unit tests with `node --test` |
| `pnpm check`  | Check formatting with Prettier        |
| `pnpm format` | Format the project with Prettier      |

## Project layout

```text
.
├─ data/
│  ├─ catalog.json          Episode ledger
│  ├─ README.md             Transcript data notice
│  └─ transcripts/          245 transcript files
├─ src/
│  ├─ index.cjs             CLI and crawl/download orchestration
│  └─ lib/
│     ├─ catalog.cjs        catalog.json I/O and on-disk episode scan
│     ├─ episode-file.cjs   File-name build/parse contract
│     ├─ episode-meta.cjs   Episode number and title parsing
│     ├─ format.cjs         Publication date and header formatting
│     ├─ http.cjs           JSON GET with retries
│     ├─ sleep.cjs          Delay helper
│     └─ transcript-html.cjs Transcript HTML extraction
├─ test/
│  └─ lib.test.cjs
├─ COPYING                  Apache-2.0 license text
└─ package.json
```

## Data and copyright

The **code** in this repository is licensed under Apache-2.0; see
[COPYING](COPYING).

The **transcript text** under `data/transcripts/` is **not** covered by that
license. It is an unofficial transcription of the Philosophize This! podcast
and remains the property of Stephen West / Philosophize This!. It is included
for personal study and research. If you are a rights holder and would like a
file removed, please open an issue and it will be removed.

## Known limitations

- The catalog is only refreshed when at least one episode is missing. A
  complete local archive exits early and does not discover newly published
  episodes yet.
- Transcript extraction expects the current Squarespace body shape
  (`.sqs-html-content` with `<p>` paragraphs). A site redesign may require an
  update.
- There is no `--force` / `--refresh` flag yet, so existing files are not
  re-fetched when the site edits a transcript.
