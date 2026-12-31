# AirPlay Button for Safari

Adds an AirPlay button to videos on web pages, so you can send just the video to an Apple TV instead of mirroring the whole screen. It also works with videos inside embedded players.

The button appears at the top left of a video when it starts, or when the mouse moves over it.

Needs Safari on a Mac. Other browsers cannot hand a video to an Apple TV this way.

## Install

1. Install the free app [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) from the Mac App Store and open it once.
2. In Safari > Settings > Extensions, turn on Userscripts and choose "Always Allow on Every Website". Embedded players often come from a different site than the page.
3. In Safari, open [airplay-button.user.js](https://raw.githubusercontent.com/kristjanspan-cell/airplay-button/main/airplay-button.user.js).
4. Click the Userscripts icon in the toolbar and install the script.
5. Reload the page with the video.

It stays installed after you quit Safari. Userscripts checks for new versions.

## Try it without installing an app

Safari removes this version when it quits, or after 24 hours.

1. Download this repository (Code > Download ZIP) and unpack it.
2. In Safari > Settings > Advanced, turn on "Show features for web developers".
3. In Settings > Developer, click Add Temporary Extension and choose the folder.
4. In Settings > Extensions, turn on AirPlay Button and allow it on all websites.

Clicking its toolbar icon does nothing. The button is on the video. Remove this version before you install the permanent one.

## Enable it on every video website

1. In Safari > Settings > Extensions, set Userscripts (or AirPlay Button) to **"Always Allow on Every Website"**. This is the step that matters most: many players live inside an iframe from a *different* domain (for example a player on `player.example.net` embedded in `site.com`), and the script can only reach them if it is allowed to run on that other domain too.
2. Reload the tab after allowing it.
3. Start the video, then move the mouse over it. The button appears at the top-left of the video.

This works on normal MP4/HLS players **and** on Media-Source-Extensions players such as YouTube, Twitch and Vimeo.

### The video is in an embedded player (cross-origin iframe)

When the video lives on a different domain than the page you opened, the script shows an extra **"Open player in new tab ↗"** button under the AirPlay button. If the AirPlay list does not open from inside the frame, tap that button — the player opens in its own tab where AirPlay works normally.

To check whether the script is reaching the embedded player, open Safari's Web Inspector (Develop > Show Web Inspector, then pick the player's frame) and look for a `[AirPlay Button] v1.3 loaded in …` line in the Console.

## When it cannot work

- **DRM-protected video** (Netflix, Disney+, Prime Video, Hulu, Apple TV+ in the browser). These players encrypt the stream and decide themselves whether AirPlay is allowed; a script cannot override that. Use the service's Apple TV app or Screen Mirroring.
- **Live camera or screen share** (WebRTC, `srcObject`). There is no address the Apple TV could fetch. Use Screen Mirroring.
- **There is no button.** The player hides its video from extensions (for example a cross-origin frame you have not allowed), or the video is smaller than 200 x 110 pixels.

## Privacy

The script makes no network requests, and it collects and stores nothing.
