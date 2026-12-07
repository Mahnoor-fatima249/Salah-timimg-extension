# Salah Time - Firefox Extension

**Salah Time** is a Firefox browser extension that helps you track prayer times and salah (prayer) schedules. It provides timely reminders and helps you stay connected with your prayer schedule no matter where you are.

## 📱 Browser Support

- **Firefox** (full support)
- **Chrome, Edge, Brave** (compatible via extension mode)

## 🚀 Installation

### For Firefox:
1. Extract this ZIP file
2. Open `about:debugging` in Firefox
3. Select "This Firefox" on the left
4. Click "Load Temporary Add-on"
5. Choose the `manifest.json` file from the extracted folder
6. The extension icon will appear in your toolbar

### For Chrome, Edge, or Brave:
1. Extract this ZIP file
2. Open `chrome://extensions` (or `edge://extensions` or `brave://extensions`)
3. Turn on **Developer mode**
4. Click **"Load unpacked"**
5. Select the extracted folder containing `manifest.json`
6. The extension is now active

## 🌟 Features

- **Prayer Times**: Get accurate prayer times based on your location
- **City Selection**: Choose your city from a comprehensive list or manually set your location
- **Language Support**: Multiple language options including Urdu and English
- **Azan Library**: Add your own azan (call to prayer) files
- **Offline Support**: Works without internet connection once prayer times are loaded
- **Salah Break Tracking**: Track prayer times throughout your day

## 🛠️ First Steps

1. Click the toolbar icon to open the extension popup
2. Click the gear icon (⚙️) to open settings
3. Change the language if desired
4. Press "Change" next to "Location" and select your city
5. Add an azan file from the Azan library

## 📂 Project Structure

```
Salah-timimg-extension/
├─ manifest.json          # Extension configuration
├─ background.js          # Background script
├─ popup.js               # Popup panel logic
├─ popup.html             # Popup UI
├─ options.html           # Options page
├─ options.js             # Options page logic
├─ praytimes.js           # Prayer time calculation
├─ cities.js              # City database
├─ hijri.js               # Hijri date conversion
├─ i18n.js                # Internationalization
├─ common.js              # Shared utilities
├─ audio.js               # Azan/audio handling
├─ sky.js                 # Sky-related functionality
├─ scene.js               # Scene management
├─ break.js               # Break time tracking
├─ common.js              # Common functions
├─ icons/
│  ├─ icon16.png
│  ├─ icon32.png
│  ├─ icon48.png
│  └─ icon128.png
├─ store-listing/
│  ├─ PRIVACY-POLICY.txt
│  ├─ STORE-LISTING.txt
│  └─ screenshots/
│     ├─ 01-sky-follows-your-prayers.png
│     ├─ 02-prayers-windows-jamaat.png
│     ├─ 03-salah-break.png
│     ├─ 04-islamic-days-qaza-nafl.png
│     ├─ 05-urdu-and-english.png
│     ├─ 06-works-offline.png
│     └─ promo-small-440x280.png
└─ README.md              # This file
```

## 📦 Store Listing

The `store-listing` folder contains:
- **Screenshots**: For Chrome Web Store, Edge Add-ons, and Firefox Add-ons pages
- **Privacy Policy**: Required for browser extension store listings
- **Store Text**: Description and metadata for each browser store

*You can delete the `store-listing` folder when loading the extension locally, but it's needed for official store submissions.*

## 🔧 Development

```bash
# Clone the repository
git clone https://github.com/Mahnoor-fatima249/Salah-timimg-extension.git

# Install in your browser
# Follow the installation instructions above
```

## 📄 License

This project is open source. Check the repository for license details.

## 🙏 Acknowledgments

- Islamic prayer time calculations
- City database contributors
- Azan sound library providers

---

**Built with ❤️ for the Muslim community**

*Help improve this extension by submitting issues or pull requests on GitHub!*