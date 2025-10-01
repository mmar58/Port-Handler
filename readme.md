# Port Controller - app.js Usage

This tool helps you find and manage processes by port or PID on Windows.

## Requirements

* Node.js installed
* Windows OS

## Usage

### 1. Show Process Info by Port

Run the following command in your terminal:

```
node app.js <port>
```

Replace `<port>` with the port number you want to check.

**Example:**

```
node app.js 8080
```

### 2. Show Detailed Process Info by PID

Get comprehensive information about a process using its PID:

```
node app.js <pid> --pid
```

**Example:**

```
node app.js 1234 --pid
```

This shows:
- Process name
- PID  
- Memory usage
- Status
- CPU time
- Command line
- Ports in use by the process

### 3. Terminate Process by Port

To find and terminate the process using a port:

```
```
node app.js <port> --kill
```

**Example:**

```
node app.js 8080 --kill
```

### 4. Terminate Process by PID

To terminate a process by its PID:

```
node app.js <pid> --pid --kill
```

**Example:**

```
node app.js 1234 --pid --kill
```

## Output

- Shows detailed process information including ports in use
- If `--kill` is used, terminates the process and shows result  
- Enhanced output with structured data for PID queries

## Notes

- Run the command in the project directory
- Administrator privileges may be required to terminate some processes
- PID mode provides more comprehensive information than port mode

---

For web GUI and API usage, see the main project README.
```

**Example:**

```
node app.js 3000 --kill
```

## Output

* Shows process info (PID, details)
* If `--kill` is used, terminates the process and shows result

## Notes

* Run the command in the project directory
* Administrator privileges may be required to terminate some processes


---

For web GUI and API usage, see the main project README.