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

## When it cannot work

- **The button is faded.** The page feeds the video in small pieces that an Apple TV cannot fetch. YouTube does this. Clicking the button tells you so.
- **There is no button.** The player hides its video from extensions, or the video is smaller than 200 x 110 pixels.

In both cases, use the service's own Apple TV app, Screen Mirroring or an HDMI cable.

## Privacy

The script makes no network requests, and it collects and stores nothing.
