const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
    const mainWindow = new BrowserWindow({
        width: 600,
        height: 800,
        minWidth: 500,
        minHeight: 700,
        backgroundColor: '#1a1a2e', // Match theme
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false // For simple proto; use preload in prod
        },
        title: "Cayo Helper"
    });

    // Remove menu bar for cleaner look
    mainWindow.setMenuBarVisibility(false);

    mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

app.whenReady().then(() => {
    createWindow();

    app.on('activate', function () {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') app.quit();
});
