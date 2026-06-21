const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

// Define local DB path in the user's application data directory
const dbPath = path.join(app.getPath('userData'), 'db.json');

// Default initial database content
const defaultDb = {
  patients: [
    { id: 1, name: "홍길동", rrnFront: "900101", rrnBack: "1234567", insurance: true, visits: 5 },
    { id: 2, name: "김철수", rrnFront: "850505", rrnBack: "1111111", insurance: true, visits: 2 },
    { id: 3, name: "이영희", rrnFront: "930707", rrnBack: "2222222", insurance: true, visits: 12 }
  ],
  doctors: [
    { id: 1, name: "홍길동", specialty: "내과 전문의", room: "제1진료실", initialQueue: 3, queue: [] },
    { id: 2, name: "이순신", specialty: "이비인후과 전문의", room: "제2진료실", initialQueue: 1, queue: [] },
    { id: 3, name: "신사임당", specialty: "소아청소년과 전문의", room: "제3진료실", initialQueue: 5, queue: [] }
  ],
  reservations: []
};

// Initialize database if it doesn't exist
function initDatabase() {
  try {
    if (!fs.existsSync(dbPath)) {
      fs.writeFileSync(dbPath, JSON.stringify(defaultDb, null, 2), 'utf8');
      console.log('Database initialized at:', dbPath);
    } else {
      console.log('Database already exists at:', dbPath);
    }
  } catch (err) {
    console.error('Failed to initialize database:', err);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: "스마트 대기 및 병원 접수 시스템",
    icon: path.join(__dirname, 'icon.png') // Fallback if no icon
  });

  // Simple check for dev mode: look for command line arguments or development env
  const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173').catch(() => {
      // If dev server not running yet, wait and try loadFile
      console.log('Dev server not available. Loading index.html directly.');
      mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
    });
    // Open DevTools in development
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC Handlers for DB operation
ipcMain.handle('db:read', async () => {
  try {
    if (!fs.existsSync(dbPath)) {
      initDatabase();
    }
    const data = fs.readFileSync(dbPath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading DB:', error);
    return defaultDb;
  }
});

ipcMain.handle('db:write', async (event, newData) => {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(newData, null, 2), 'utf8');
    return { success: true };
  } catch (error) {
    console.error('Error writing DB:', error);
    return { success: false, error: error.message };
  }
});

app.whenReady().then(() => {
  initDatabase();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
