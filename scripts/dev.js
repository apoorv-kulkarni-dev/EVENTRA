const fs = require('fs');
const path = require('path');
const http = require('http');
const net = require('net');
const { spawn, execSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const SERVER_DIR = path.join(ROOT_DIR, 'server');
const FRONTEND_DIR = path.join(ROOT_DIR, 'frontend');
const IS_PROD = process.argv.includes('--prod');
const IS_WIN = process.platform === 'win32';

const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  gray: '\x1b[90m',
};

function parseEnvFile(filePath) {
  const result = {};
  if (!fs.existsSync(filePath)) return result;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^['"]|['"]$/g, '');
    result[key] = val;
  }
  return result;
}

function ensureEnvFile(dir, label) {
  const envPath = path.join(dir, '.env');
  const examplePath = path.join(dir, '.env.example');
  if (!fs.existsSync(envPath) && fs.existsSync(examplePath)) {
    fs.copyFileSync(examplePath, envPath);
    console.log(`${COLORS.yellow}[SETUP] Created ${label}/.env from .env.example${COLORS.reset}`);
  }
  return parseEnvFile(envPath);
}

function runSyncCommand(cmd, args, cwd) {
  if (IS_WIN) {
    execSync(`cmd.exe /d /s /c ${cmd} ${args.join(' ')}`, { cwd, stdio: 'inherit' });
  } else {
    execSync(`${cmd} ${args.join(' ')}`, { cwd, stdio: 'inherit' });
  }
}

function ensureDependencies(dir, label) {
  const nodeModulesPath = path.join(dir, 'node_modules');
  if (!fs.existsSync(nodeModulesPath)) {
    console.log(`${COLORS.yellow}[SETUP] Installing dependencies in ${label}/...${COLORS.reset}`);
    runSyncCommand('npm', ['install'], dir);
  }
}

function spawnNpm(args, label, color) {
  const child = IS_WIN
    ? spawn('cmd.exe', ['/d', '/s', '/c', 'npm', ...args], {
        cwd: ROOT_DIR,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    : spawn('npm', args, {
        cwd: ROOT_DIR,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

  const prefix = `${color}[${label}]${COLORS.reset}`;

  const pipeLines = (stream, isErr = false) => {
    let buffer = '';
    stream.on('data', (chunk) => {
      buffer += chunk.toString();
      const parts = buffer.split(/\r?\n/);
      buffer = parts.pop() || '';
      for (const line of parts) {
        if (line.trim().length === 0) continue;
        const target = isErr ? process.stderr : process.stdout;
        target.write(`${prefix} ${line}\n`);
      }
    });
    stream.on('end', () => {
      if (buffer.trim().length > 0) {
        const target = isErr ? process.stderr : process.stdout;
        target.write(`${prefix} ${buffer}\n`);
      }
    });
  };

  pipeLines(child.stdout, false);
  pipeLines(child.stderr, true);
  return child;
}

function killProcessTree(child) {
  if (!child || !child.pid || child.killed) return;
  try {
    if (IS_WIN) {
      execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    // Process already exited
  }
}

function isPortBusy(port) {
  return new Promise((resolve) => {
    const tester = net.createConnection({ port, host: '127.0.0.1' }, () => {
      tester.end();
      resolve(true);
    });
    tester.on('error', () => {
      const testerV6 = net.createConnection({ port, host: '::1' }, () => {
        testerV6.end();
        resolve(true);
      });
      testerV6.on('error', () => resolve(false));
    });
  });
}

function waitForBackendHealth(port, timeoutMs = 15000) {
  const startedAt = Date.now();
  return new Promise((resolve) => {
    const attempt = () => {
      const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
        res.resume();
        if (res.statusCode === 200) {
          resolve(true);
        } else {
          retry();
        }
      });
      req.on('error', retry);
      req.setTimeout(1000, () => {
        req.destroy();
        retry();
      });
    };

    const retry = () => {
      if (Date.now() - startedAt >= timeoutMs) {
        resolve(false);
        return;
      }
      setTimeout(attempt, 300);
    };

    attempt();
  });
}

async function main() {
  console.log(`\n${COLORS.bold}${COLORS.cyan}========================================================${COLORS.reset}`);
  console.log(`${COLORS.bold}${COLORS.green} EVNTRA Full-Stack Runner (${IS_PROD ? 'Production Preview' : 'Dev Mode'})${COLORS.reset}`);
  console.log(`${COLORS.cyan}========================================================${COLORS.reset}\n`);

  const serverEnv = ensureEnvFile(SERVER_DIR, 'server');
  const frontendEnv = ensureEnvFile(FRONTEND_DIR, 'frontend');

  ensureDependencies(SERVER_DIR, 'server');
  ensureDependencies(FRONTEND_DIR, 'frontend');

  const backendPort = Number(serverEnv.PORT) || 5001;
  const frontendPort = Number(frontendEnv.VITE_PORT) || 3000;
  const configuredBackendUrl = frontendEnv.VITE_BACKEND_URL || `http://localhost:${backendPort}`;

  if (!configuredBackendUrl.includes(`:${backendPort}`)) {
    console.log(
      `${COLORS.yellow}[WARN] server/.env PORT (${backendPort}) differs from frontend/.env VITE_BACKEND_URL (${configuredBackendUrl}).${COLORS.reset}\n`
    );
  }

  if (IS_PROD && !fs.existsSync(path.join(FRONTEND_DIR, 'dist'))) {
    console.log(`${COLORS.yellow}[SETUP] Building frontend production bundle...${COLORS.reset}`);
    runSyncCommand('npm', ['--prefix', 'frontend', 'run', 'build'], ROOT_DIR);
  }

  const backendBusy = await isPortBusy(backendPort);
  if (backendBusy) {
    console.error(
      `${COLORS.red}[ERROR] Backend port ${backendPort} is already in use.${COLORS.reset}\n` +
      `Stop the running process on port ${backendPort} or change PORT in server/.env (and VITE_BACKEND_URL in frontend/.env).`
    );
    process.exit(1);
  }

  const children = [];
  let shuttingDown = false;

  const shutdown = (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n${COLORS.yellow}[EVNTRA] Stopping backend and frontend servers...${COLORS.reset}`);
    for (const child of children) {
      killProcessTree(child);
    }
    process.exit(exitCode);
  };

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));

  // 1. Start Backend First
  const backendArgs = ['--prefix', 'server', 'run', IS_PROD ? 'start' : 'dev'];
  const backendProc = spawnNpm(backendArgs, 'BACKEND ', COLORS.cyan);
  children.push(backendProc);

  backendProc.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`${COLORS.red}[BACKEND] Exited unexpectedly with code ${code ?? 1}.${COLORS.reset}`);
      shutdown(code || 1);
    }
  });

  console.log(`${COLORS.gray}[EVNTRA] Waiting for backend health check on port ${backendPort}...${COLORS.reset}`);
  const healthy = await waitForBackendHealth(backendPort);
  if (shuttingDown) return;

  if (healthy) {
    console.log(`${COLORS.green}[EVNTRA] Backend ready at http://localhost:${backendPort}/api/health${COLORS.reset}`);
  } else {
    console.log(`${COLORS.yellow}[EVNTRA] Backend still initializing; starting frontend now...${COLORS.reset}`);
  }

  // 2. Start Frontend
  const frontendArgs = ['--prefix', 'frontend', 'run', IS_PROD ? 'preview' : 'dev'];
  const frontendProc = spawnNpm(frontendArgs, 'FRONTEND', COLORS.magenta);
  children.push(frontendProc);

  frontendProc.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`${COLORS.red}[FRONTEND] Exited unexpectedly with code ${code ?? 1}.${COLORS.reset}`);
      shutdown(code || 1);
    }
  });

  console.log(`${COLORS.bold}${COLORS.green}[EVNTRA] App URLs:${COLORS.reset}`);
  console.log(`  Student / Public Site : ${COLORS.cyan}http://localhost:${IS_PROD ? 4173 : frontendPort}/${COLORS.reset}`);
  console.log(`  Owner Portal Login    : ${COLORS.cyan}http://localhost:${IS_PROD ? 4173 : frontendPort}/owner/login${COLORS.reset}`);
  console.log(`  Backend API & Socket  : ${COLORS.cyan}http://localhost:${backendPort}/api/health${COLORS.reset}\n`);
}

main().catch((err) => {
  console.error(`${COLORS.red}[EVNTRA] Failed to start:${COLORS.reset}`, err);
  process.exit(1);
});
