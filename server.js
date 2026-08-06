const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
const os = require('os');
const platform = os.platform();

const app = express();
const PORT = 8555;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

function findProcessByPort(port) {
    return new Promise((resolve, reject) => {
        if (platform === 'win32') {
            exec(`netstat -ano | findstr :${port}`, (err, stdout) => {
                if (err || !stdout) return reject('No process found on port ' + port);
                const lines = stdout.trim().split('\n');
                for (const line of lines) {
                    const parts = line.trim().split(/\s+/);
                    if (parts.length >= 5) {
                        const pid = parts[4];
                        exec(`tasklist /FI "PID eq ${pid}"`, (err2, stdout2) => {
                            if (err2 || !stdout2) return reject('Could not get process info');
                            resolve({ pid, info: stdout2 });
                        });
                        return;
                    }
                }
                reject('No process found on port ' + port);
            });
        } else {
            exec(`lsof -i :${port} -t`, (err, stdout) => {
                if (err || !stdout) return reject('No process found on port ' + port);
                const pid = stdout.trim().split('\n')[0];
                if (!pid) return reject('No process found on port ' + port);
                exec(`ps -p ${pid}`, (err2, stdout2) => {
                    if (err2 || !stdout2) return reject('Could not get process info');
                    resolve({ pid, info: stdout2 });
                });
            });
        }
    });
}

function getProcessInfoByPID(pid) {
    return new Promise(async (resolve, reject) => {
        try {
            if (platform === 'win32') {
                // Get basic process info
                const basicInfo = await new Promise((res, rej) => {
                    exec(`tasklist /FI "PID eq ${pid}" /FO CSV /V`, (err, stdout) => {
                        if (err || !stdout) return rej('Process not found');
                        const lines = stdout.trim().split('\n');
                        if (lines.length < 2) return rej('Process not found');
                        const data = lines[1].split('","').map(s => s.replace(/"/g, ''));
                        res({
                            name: data[0],
                            pid: data[1],
                            memory: data[4],
                            status: data[5],
                            cpu: data[6] || 'N/A',
                            commandLine: data[8] || 'N/A'
                        });
                    });
                });

                // Get ports used by this process
                const ports = await new Promise((res) => {
                    exec(`netstat -ano | findstr ${pid}`, (err, stdout) => {
                        if (err || !stdout) return res([]);
                        const portList = [];
                        const lines = stdout.trim().split('\n');
                        for (const line of lines) {
                            const match = line.match(/:([0-9]+)/);
                            if (match) portList.push(match[1]);
                        }
                        res([...new Set(portList)]); // Remove duplicates
                    });
                });

                resolve({ ...basicInfo, ports });
            } else {
                const basicInfo = await new Promise((res, rej) => {
                    exec(`ps -p ${pid} -o comm,pmem,stat,pcpu,args`, (err, stdout) => {
                        if (err || !stdout) return rej('Process not found');
                        const lines = stdout.trim().split('\n');
                        if (lines.length < 2) return rej('Process not found');
                        const dataLine = lines[1].trim();
                        const parts = dataLine.split(/\s+/);
                        const name = parts[0];
                        const memory = parts[1] + '%';
                        const status = parts[2];
                        const cpu = parts[3] + '%';
                        const commandLine = parts.slice(4).join(' ');
                        res({
                            name,
                            pid,
                            memory,
                            status,
                            cpu,
                            commandLine
                        });
                    });
                });

                const ports = await new Promise((res) => {
                    exec(`lsof -a -p ${pid} -i -P -n`, (err, stdout) => {
                        if (err || !stdout) return res([]);
                        const portList = [];
                        const lines = stdout.trim().split('\n');
                        for (let i = 1; i < lines.length; i++) {
                            const line = lines[i];
                            const match = line.match(/:([0-9]+)/);
                            if (match) portList.push(match[1]);
                        }
                        res([...new Set(portList)]);
                    });
                });

                resolve({ ...basicInfo, ports });
            }
        } catch (e) {
            reject(e);
        }
    });
}

function killProcess(pid) {
    return new Promise((resolve, reject) => {
        if (platform === 'win32') {
            exec(`taskkill /PID ${pid} /F`, (err, stdout) => {
                if (err) return reject('Failed to kill process');
                resolve(stdout);
            });
        } else {
            exec(`kill -9 ${pid}`, (err, stdout) => {
                if (err) return reject('Failed to kill process');
                resolve(`Process ${pid} terminated.`);
            });
        }
    });
}

app.get('/api/process/:port', async (req, res) => {
    const port = req.params.port;
    try {
        const { pid, info } = await findProcessByPort(port);
        res.json({ pid, info });
    } catch (e) {
        res.status(404).json({ error: e });
    }
});

app.get('/api/pid/:pid', async (req, res) => {
    const pid = req.params.pid;
    try {
        const processInfo = await getProcessInfoByPID(pid);
        res.json(processInfo);
    } catch (e) {
        res.status(404).json({ error: e });
    }
});

app.post('/api/kill/:pid', async (req, res) => {
    const pid = req.params.pid;
    try {
        const result = await killProcess(pid);
        res.json({ result });
    } catch (e) {
        res.status(500).json({ error: e });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
