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
- OneDrive sign-in, folder browsing, multi-selection, download, and local import

The four initial library rows are visual sample content. Importing an audio file creates a real browser object URL and plays it locally without uploading it.

## Configure OneDrive

1. Register a Single-page application in Microsoft Entra ID.
2. Allow personal Microsoft accounts and organizational accounts if both should be supported.
3. Add each exact local and deployed URL as a Single-page application redirect URI.
4. Add the delegated Microsoft Graph permission `Files.Read`.
5. Put the Application (client) ID in `config.js`. Do not add a client secret.

The app uses MSAL with authorization code + PKCE, browses OneDrive through Microsoft Graph, and copies selected audio into the private `Nulnote Music` browser folder. OneDrive's temporary download URLs are used immediately and are not saved.

## Production integration

- iPhone delivery: wrap this UI in a native shell or ship as a PWA, and use IndexedDB/filesystem storage for persistence between sessions.
