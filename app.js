const { exec } = require('child_process');

/**
 * Find the process using a specific port (Windows)
 * @param {number} port
 * @returns {Promise<{pid: string, info: string}>}
 */
function findProcessByPort(port) {
    return new Promise((resolve, reject) => {
        // netstat -ano | findstr :<port>
        exec(`netstat -ano | findstr :${port}`, (err, stdout, stderr) => {
            if (err || !stdout) return reject('No process found on port ' + port);
            // Parse output to get PID
            const lines = stdout.trim().split('\n');
            for (const line of lines) {
                const parts = line.trim().split(/\s+/);
                if (parts.length >= 5) {
                    const pid = parts[4];
                    // Get process info
                    exec(`tasklist /FI "PID eq ${pid}"`, (err2, stdout2) => {
                        if (err2 || !stdout2) return reject('Could not get process info');
                        resolve({ pid, info: stdout2 });
                    });
                    return;
                }
            }
            reject('No process found on port ' + port);
        });
    });
}

/**
 * Get detailed process information by PID
 * @param {string} pid
 * @returns {Promise<{pid: string, name: string, memory: string, cpu: string, ports: string[], commandLine: string}>}
 */
function getProcessInfoByPID(pid) {
    return new Promise(async (resolve, reject) => {
        try {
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
        } catch (e) {
            reject(e);
        }
    });
}

/**
 * Kill a process by PID (Windows)
 * @param {string} pid
 * @returns {Promise<string>}
 */
function killProcess(pid) {
    return new Promise((resolve, reject) => {
        exec(`taskkill /PID ${pid} /F`, (err, stdout, stderr) => {
            if (err) return reject('Failed to kill process');
            resolve(stdout);
        });
    });
}

// Example usage:
async function main() {
    const args = process.argv.slice(2);
    const pidMode = args.includes('--pid');
    const killMode = args.includes('--kill');
    const value = args.find(arg => !arg.startsWith('--'));
    
    if (!value) {
        console.log('Usage:');
        console.log('  node app.js <port> [--kill]           - Find process by port');
        console.log('  node app.js <pid> --pid [--kill]      - Get process info by PID');
        return;
    }
    
    try {
        if (pidMode) {
            // Get process info by PID
            const processInfo = await getProcessInfoByPID(value);
            console.log('\n=== Process Information ===');
            console.log(`Name: ${processInfo.name}`);
            console.log(`PID: ${processInfo.pid}`);
            console.log(`Memory: ${processInfo.memory}`);
            console.log(`Status: ${processInfo.status}`);
            console.log(`CPU Time: ${processInfo.cpu}`);
            console.log(`Command Line: ${processInfo.commandLine}`);
            console.log(`Ports in use: ${processInfo.ports.length > 0 ? processInfo.ports.join(', ') : 'None'}`);
            
            if (killMode) {
                const result = await killProcess(value);
                console.log('\nProcess terminated:', result);
            }
        } else {
            // Find process by port (original functionality)
            const { pid, info } = await findProcessByPort(value);
            console.log('Process info:\n', info);
            if (killMode) {
                const result = await killProcess(pid);
                console.log('Process terminated:', result);
            }
        }
    } catch (e) {
        console.error('Error:', e);
    }
}

main();
