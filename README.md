# Nulnote player

A mobile-first local music player prototype for iPhone.

## Run it

Open `index.html` in a browser, or serve this folder with any static server. On mobile Safari, the page can be added to the Home Screen for an app-like experience.

## Included

- Sequential playback and random-next mode
- Searchable local library
- Tag filters and favorites
- Multi-file local audio import using the device file picker
- Persistent mini-player with progress bar
- OneDrive import entry point
- YouTube-link import queue entry point

The four initial library rows are visual sample content. Importing an audio file creates a real browser object URL and plays it locally without uploading it.

## Production integrations

- OneDrive: use Microsoft Graph OAuth + the Files picker, then download selected files into an app-managed local store.
- YouTube links: route URLs through a compliant server-side ingestion service; do not expose a converter credential in the client.
- iPhone delivery: wrap this UI in a native shell or ship as a PWA, and use IndexedDB/filesystem storage for persistence between sessions.
