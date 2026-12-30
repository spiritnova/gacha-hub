# Gacha Hub

Your gacha pull trackers in one place, on your own PC. Pick the games you play, and the hub downloads their trackers and puts your pulls, pity and newest 5★s from all of them on one page.

![The hub's Home page, with the last ten 5★s from every game and the pity on each banner](docs/home.webp)

**Games so far**

| Game | Tracker |
| --- | --- |
| Wuthering Waves | [WuWa Companion](https://github.com/spiritnova/wuwa-companion): pulls, pull planner, builds, echoes, teams and more |
| Silver Palace | Pull tracker made for the hub: pity and guarantees on every banner, 50/50s, luck, full history, and a collection you can edit, with the free copies from the story and events. Share makes a picture of a banner: your pulls, luck and every 5★. Click anyone in Recent Pulls for a picture of just that pull |
| Zenless Zone Zero | Pull tracker made for the hub: pity and guarantees on every channel, won and lost S-Ranks, luck, full history, a pull planner, and a collection of your Agents, W-Engines and Bangboo you can edit. Share makes a picture of a channel, with your luck and every S-Rank, or of a single pull. Takes backups from other trackers |

More games are on the way.

Everything runs on Windows 10 and 11, in any browser. It's free, and you don't need an account.

## Install

1. Download **Gacha-Hub.zip** from the [latest release](https://github.com/spiritnova/gacha-hub/releases/latest).
2. Right-click it, choose **Extract All**, and put the folder anywhere (for example on your Desktop).
3. Double-click **Gacha Hub.bat**. The hub opens in your browser. From then on it also reads your new pulls each time, while you look around.
4. Pick your games and click **Add**.

![Picking your games](docs/games.webp)

If Windows says "Windows protected your PC", click **More info**, then **Run anyway**. That shows up for any downloaded .bat file.

The first time you click a button like **Add**, your browser asks if it may open Windows PowerShell. That's the hub doing what you clicked, because a web page can't change files by itself. Allow it.

Already using WuWa Companion? The hub looks for it on your Desktop, in Documents and in Downloads, and uses the copy you have with all its pulls. Nothing is downloaded twice.

## Get your pulls

Home shows these steps too, on the card of every game that has no pulls yet. New to the hub? **Show me around** at the bottom of a page starts a short tour.

**Wuthering Waves**

1. In the game, open **Convene**, then **History**, and leave it open.
2. The first time, press **Get my pulls** on the hub's Home page. After that, the hub reads your new pulls every time it starts, or when you press **Update pulls** on Home. If your link has expired, open your Convene History in the game first.

**Silver Palace**

1. Open the game and log in. Keep Revelation Records closed, and turn off any VPN.
2. Press **Get my pulls** on the hub's Home page, or double-click **New Silver Palace link.bat**. When Windows asks about a certificate, press **Yes**.
3. In the game, open **Revelation Records** and click each banner. Wait for each one to load.
4. Go back to the window and press **Enter**. Don't close it before it finishes.

After that, **Update pulls** on its page gets your new pulls, and so does opening the hub with **Gacha Hub.bat**. The link expires after a while. Then do these steps again.

<details>
<summary>Why does Silver Palace need a certificate?</summary>

The game doesn't save the link to your pull history anywhere on your PC, so the only way to get it is to read it while the game loads that page. For that, the script puts itself between the game and its pull history server for as long as it runs. Windows only allows this with a certificate it trusts.

- It only covers the game's pull history servers. All your other connections go straight through and are never looked at.
- The certificate is made on your PC. Its private key is deleted right away.
- When the script ends, it removes the certificate and puts your proxy settings back. That's why you shouldn't close the window early.

You can read the whole script: it's `silver-palace\get-link.ps1`, in the hub's folder once you've added Silver Palace. It's based on the one by [TrackMyPulls](https://github.com/an2nin/trackmypulls-gacha-data).

</details>

| Letter | Night sky |
| --- | --- |
| ![The Silver Palace tracker with the Letter look](docs/silver-palace-letter.webp) | ![The Silver Palace tracker with the Night sky look](docs/silver-palace-night.webp) |

**Zenless Zone Zero**

1. In the game, open **Signal Search**, then its history. Wait until the list shows.
2. Press **Update pulls** (**Get my pulls** the first time) on its page. If your browser asks to open Windows PowerShell, allow it. **Zenless Zone Zero.bat** does the same.

The game deletes pulls after about six months, so do this now and then. Pulls you've read once stay in the hub for good.

Pulls saved in another tracker? Export them there, then drop the file onto **Zenless Zone Zero.bat**. It takes backups from rng.moe, and UIGF files, which many trackers can save. Nothing is added twice.

| Street | Blackout |
| --- | --- |
| ![The Zenless Zone Zero tracker with the Street look](docs/zzz-street.webp) | ![The Zenless Zone Zero tracker with the Blackout look](docs/zzz-blackout.webp) |

## Friends

Signing in is optional. With an account you can add friends by username and see which games they play, with their name and UID in each one if they choose to show it. It's the same account as Friends in WuWa Companion, so the friends you have there are already here.

![The Friends page](docs/friends.webp)

## Update

When a new version is out, a gold button for it shows up at the top of the hub. Click it, and the page reloads when it's done. **Update Gacha Hub.bat** does the same.

Your games, pulls and settings are kept. The files that were replaced stay in `old-versions\hub` until the next update.

## Your data

- **Wuthering Waves** pulls are in the `wuwa-data` folder of the WuWa app.
- **Silver Palace** pulls are in `silver-palace\data`. What you change in its Collection is kept in your browser, so it has the same **Backup** as Zenless Zone Zero below.
- **Zenless Zone Zero** pulls are in `zzz\data`. What you change in its Collection, Inventory and Pull Planner is kept in your browser, so clearing the browser's data removes it. **Backup** on its Collection page saves all of that to a file, and loads it back.

Back up those folders to keep your pulls, because the games may not keep old ones forever. Removing a game from the hub never deletes them: add it again and they're back.

## What gets shared

If you never sign in, your pulls, names and UIDs aren't uploaded anywhere. The Silver Palace link is stored encrypted for your Windows account, and is only ever sent to the game's own server. The Zenless Zone Zero link is read from the game's own files, sent only to HoYoverse's server, and not saved by the hub. The hub does go online to look for new versions and new banners on GitHub, and to get the games' pictures.

When you sign in with Google, this is kept online:

- **From Google**: your account ID, email address, name and picture, used only to sign you in. Your email is never shown to anyone.
- **Your profile**: the username, display name and avatar you pick.
- **Your friends**: who you've sent requests to and who you're friends with.
- **Your games**, if you choose to show them: which ones you play, your name in each, and your UID if you turn it on. Only friends you've accepted see names and UIDs.

Your pulls are never uploaded. To remove everything online, open your account page and choose **Delete account**. This also deletes your Friends account in WuWa Companion, because it's the same one. The [privacy page](https://wuwa-companion-web.vercel.app/privacy) has the details.

## Something wrong?

[Open an issue](https://github.com/spiritnova/gacha-hub/issues) and say what you clicked and what happened. If a window showed an error, a screenshot of it helps a lot.

Never post your Silver Palace link (the long text that starts with `uid=`) or a Zenless Zone Zero history link (it has `authkey=` in it). Anyone who has one can see your pull history until it expires.

## Remove it

Copy the data folders above somewhere safe if you want to keep your pulls, then delete the hub's folder. Your browser may still remember your sign-in, so sign out on the hub first if you used it. Windows keeps one small setting that lets the hub's buttons work. To remove that too, open PowerShell and run:

```powershell
Remove-Item HKCU:\Software\Classes\gachahub -Recurse
```

## Credits

- Pulls come from each game's own pull history.
- Pictures come from the [Silver Palace wiki](https://silverpalace.fandom.com/), the [Wuthering Waves wiki](https://wutheringwaves.fandom.com/), the [Zenless Zone Zero wiki](https://zenless-zone-zero.fandom.com/), and the official [Silver Palace](https://silverpalace.elementagames.com/en-us/) and [Zenless Zone Zero](https://zenless.hoyoverse.com/en-us/main) sites. They're downloaded to your PC and aren't part of this project's files.
- The Silver Palace link capture is based on the script by [TrackMyPulls](https://github.com/an2nin/trackmypulls-gacha-data) (MIT license).
- Zenless Zone Zero's channel rules, shop prices and banner dates come from its wiki, the W-Engine base rate from [Game8](https://game8.co/games/Zenless-Zone-Zero/archives/435687) and [Prydwen](https://www.prydwen.gg/zenless/guides/gacha-system), and its names from [Enka.Network](https://github.com/EnkaNetwork/API-docs) and [Nanoka](https://nanoka.cc/).
- Where WuWa Companion gets its data is listed on [its own page](https://github.com/spiritnova/wuwa-companion#credits).

Gacha Hub is a fan project and isn't affiliated with or endorsed by Kuro Games, Elementa Games or HoYoverse. The games, and their pictures, names and data, belong to their makers. The pulls, names and UIDs in the screenshots are made up.

## License

All rights reserved. You're welcome to download and use the hub, but the code may not be copied, changed, shared or reused without permission. The Silver Palace link capture stays under its own MIT license. See [LICENSE](LICENSE.txt).
