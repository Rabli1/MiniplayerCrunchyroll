# Crunchyroll Mini+ (Chrome Manifest V3)

## Installation
1. Download this repository as ZIP (Code > Download ZIP), or clone it.
2. Open `chrome://extensions` in Google Chrome (116 or newer).
3. Turn on **Developer mode** (top-right).
4. Click **Load unpacked** and choose the folder containing `manifest.json`.
5. Open a Crunchyroll episode, start playback, and click the extension toolbar icon.
6. Click **Open / close mini-player**. Choose Custom window or Native PiP from the popup.
7. Optional shortcut: Alt+Shift+P (on macOS Ctrl+Shift+P); customize at `chrome://extensions/shortcuts`.

## Features
- Minimal icon-only controls that appear on hover or keyboard focus in the custom mini-player (no persistent text bar).
- Next episode button (skip to the next episode) uses Crunchyroll's own page links or buttons when available. Because Crunchyroll navigation loads a new episode, the PiP window may close and need reopening.
- Chrome Document Picture-in-Picture window with play/pause, ±10 seconds, seek, volume, speed, and return-to-tab controls.
- Native PiP fallback selectable from popup.
- Optional automatic PiP on tab switch (best effort; browser user-activation rules can block it).
- Browser TextTrack subtitle display when an active cue track is exposed.
- Settings synchronized using `chrome.storage.sync`.

## Limitations and risks
- **Not affiliated with Crunchyroll.** This is an experimental personal extension.
- **DRM is not bypassed.** Protected video may be black, may refuse playback, or may fail when moved to another document. The extension does not decrypt, capture, or download streams.
- Custom mode physically moves the `<video>` element to a Document PiP window, which may break Crunchyroll's player, subtitles, controls, or playback. Closing the window attempts to restore it. If playback fails, refresh the tab and try Native mode.
- Crunchyroll may render subtitles as overlays, canvas, or separate tracks. Those are not accessible via HTMLVideoElement.textTracks, so subtitles often **will not display** in the mini-player.
- Auto PiP is not guaranteed because opening a PiP window generally requires user activation; clicking the toolbar button is the reliable path.
- Chrome PiP window is typically always-on-top; actual behavior depends on OS/browser.
- Only `www.crunchyroll.com` is matched. Site redesigns may require maintenance.
- No external libraries, analytics, remote scripts, or network requests are used by this extension.

## Troubleshooting
- **No video found:** Start an episode and wait for the player to load. Refresh after installing the extension.
- **Custom mode fails:** Select Native Picture-in-Picture in the popup.
- **Black video / playback stops:** Close the PiP window, refresh Crunchyroll, and try Native mode. DRM restrictions cannot be overridden by this extension.
- **Subtitles missing:** Try Crunchyroll's native subtitles in the original player; browser-exposed tracks may be absent.
- **Shortcut not working:** Check `chrome://extensions/shortcuts` for conflicts.


- **`disablePictureInPicture` error:** In native mode, the extension temporarily clears the video's `disablePictureInPicture` attribute and restores it after PiP exits or if opening fails. This does not override DRM or other browser restrictions. Reload the unpacked extension and refresh the episode after updating.

## Privacy
The extension reads only Crunchyroll pages to locate the HTML video element and stores local settings in Chrome sync storage. No data is transmitted by extension code.
