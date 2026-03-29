# Clear Browser Cache Instructions

If you're still seeing duplicate headers or the old Lovable favicon, you need to clear your browser cache.

## Chrome/Edge
1. Press `Ctrl + Shift + Delete` (or `Cmd + Shift + Delete` on Mac)
2. Select "Cached images and files"
3. Select "All time" for time range
4. Click "Clear data"
5. Hard refresh: `Ctrl + Shift + R` (or `Cmd + Shift + R` on Mac)

## Firefox
1. Press `Ctrl + Shift + Delete` (or `Cmd + Shift + Delete` on Mac)
2. Select "Cache"
3. Select "Everything" for time range
4. Click "Clear Now"
5. Hard refresh: `Ctrl + Shift + R` (or `Cmd + Shift + R` on Mac)

## Safari
1. Press `Cmd + Option + E` to empty caches
2. Or go to Safari > Preferences > Advanced > Show Develop menu
3. Then Develop > Empty Caches
4. Hard refresh: `Cmd + Option + R`

## Alternative: Incognito/Private Window
Open the application in an incognito/private window to bypass cache:
- Chrome/Edge: `Ctrl + Shift + N`
- Firefox: `Ctrl + Shift + P`
- Safari: `Cmd + Shift + N`

## Force Favicon Refresh
1. Open DevTools (F12)
2. Go to Network tab
3. Check "Disable cache"
4. Hard refresh the page
5. Or manually visit: `http://localhost:5173/favicon.svg?v=2`
