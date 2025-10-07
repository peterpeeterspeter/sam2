#!/usr/bin/env node

/**
 * Memory Monitor for Ghost Mannequin Pipeline
 * Monitors memory usage and triggers cleanup/restart when thresholds exceeded
 * Based on 2024 research findings for SAM/Canvas memory management
 */

const os = require('os');
const fs = require('fs');
const path = require('path');

class GhostMemoryMonitor {
  constructor() {
    this.config = {
      monitorInterval: parseInt(process.env.MONITOR_INTERVAL) || 10000, // 10 seconds
      memoryAlertThreshold: parseInt(process.env.MEMORY_ALERT_THRESHOLD) || 350, // 350MB
      memoryRestartThreshold: parseInt(process.env.MEMORY_RESTART_THRESHOLD) || 400, // 400MB
      targetProcess: process.env.TARGET_PROCESS || 'ghost-mannequin-pipeline',
      logFile: path.join(__dirname, '../logs/memory-monitor.log'),
      maxLogSize: 10 * 1024 * 1024, // 10MB max log file
      alertCooldown: 30000 // 30 seconds between alerts
    };
    
    this.lastAlertTime = 0;
    this.consecutiveHighMemoryCount = 0;
    this.isShuttingDown = false;
    
    // Ensure logs directory exists
    this.ensureLogsDirectory();
    
    this.log('Memory Monitor started', {
      alertThreshold: `${this.config.memoryAlertThreshold}MB`,
      restartThreshold: `${this.config.memoryRestartThreshold}MB`,
      targetProcess: this.config.targetProcess,
      interval: `${this.config.monitorInterval}ms`
    });
  }
  
  /**
   * Start monitoring memory usage
   */
  start() {
    this.log('Starting memory monitoring...');
    
    // Set up graceful shutdown
    process.on('SIGINT', () => this.shutdown('SIGINT'));
    process.on('SIGTERM', () => this.shutdown('SIGTERM'));
    process.on('uncaughtException', (error) => {
      this.log('Uncaught exception in memory monitor', { error: error.message });
      this.shutdown('UNCAUGHT_EXCEPTION');
    });
    
    // Start monitoring loop
    this.monitorLoop();
  }
  
  /**
   * Main monitoring loop
   */
  async monitorLoop() {
    try {
      while (!this.isShuttingDown) {
        await this.checkMemoryUsage();
        await this.sleep(this.config.monitorInterval);
      }
    } catch (error) {
      this.log('Error in monitoring loop', { error: error.message });
      if (!this.isShuttingDown) {
        setTimeout(() => this.monitorLoop(), 5000); // Restart after 5 seconds
      }
    }
  }
  
  /**
   * Check memory usage of target process and system
   */
  async checkMemoryUsage() {
    try {
      // Get system memory info
      const systemMemory = this.getSystemMemoryInfo();
      
      // Get target process memory info
      const processMemory = await this.getProcessMemoryInfo();
      
      // Log current memory state
      this.log('Memory check', {
        system: `${systemMemory.usedMB}MB / ${systemMemory.totalMB}MB (${systemMemory.usagePercent}%)`,
        process: processMemory ? `${processMemory.memoryMB}MB` : 'Not found',
        threshold: `${this.config.memoryAlertThreshold}MB alert, ${this.config.memoryRestartThreshold}MB restart`
      });
      
      if (processMemory) {
        await this.handleProcessMemoryCheck(processMemory);
      } else {
        this.log('Target process not found', { processName: this.config.targetProcess });
        this.consecutiveHighMemoryCount = 0;
      }
      
      // Check system memory as well
      if (systemMemory.usagePercent > 85) {
        this.log('High system memory usage detected', systemMemory);
      }
      
    } catch (error) {
      this.log('Error checking memory usage', { error: error.message });
    }
  }
  
  /**
   * Handle process memory check results
   */
  async handleProcessMemoryCheck(processMemory) {
    const memoryMB = processMemory.memoryMB;
    
    if (memoryMB > this.config.memoryRestartThreshold) {
      this.consecutiveHighMemoryCount++;
      this.log('Memory restart threshold exceeded', {
        current: `${memoryMB}MB`,
        threshold: `${this.config.memoryRestartThreshold}MB`,
        consecutive: this.consecutiveHighMemoryCount
      });
      
      // Trigger restart after 2 consecutive high readings (20 seconds)
      if (this.consecutiveHighMemoryCount >= 2) {
        await this.triggerProcessRestart(processMemory);
      }
      
    } else if (memoryMB > this.config.memoryAlertThreshold) {
      this.consecutiveHighMemoryCount++;
      
      // Send alert (with cooldown)
      const now = Date.now();
      if (now - this.lastAlertTime > this.config.alertCooldown) {
        this.log('Memory alert threshold exceeded', {
          current: `${memoryMB}MB`,
          threshold: `${this.config.memoryAlertThreshold}MB`,
          consecutive: this.consecutiveHighMemoryCount
        });
        this.lastAlertTime = now;
        
        // Trigger garbage collection if available
        await this.triggerGarbageCollection(processMemory);
      }
      
    } else {
      // Reset counter when memory is normal
      if (this.consecutiveHighMemoryCount > 0) {
        this.log('Memory usage back to normal', { current: `${memoryMB}MB` });
        this.consecutiveHighMemoryCount = 0;
      }
    }
  }
  
  /**
   * Get system memory information
   */
  getSystemMemoryInfo() {
    const totalMB = Math.round(os.totalmem() / 1024 / 1024);
    const freeMB = Math.round(os.freemem() / 1024 / 1024);
    const usedMB = totalMB - freeMB;
    const usagePercent = Math.round((usedMB / totalMB) * 100);
    
    return { totalMB, freeMB, usedMB, usagePercent };
  }
  
  /**
   * Get process memory information using PM2 or process inspection
   */
  async getProcessMemoryInfo() {
    try {
      // Try to get process info via PM2 first
      const pm2Info = await this.getPM2ProcessInfo();
      if (pm2Info) {
        return pm2Info;
      }
      
      // Fallback to process inspection
      return await this.getProcessInfoByName();
      
    } catch (error) {
      this.log('Error getting process memory info', { error: error.message });
      return null;
    }
  }
  
  /**
   * Get process info via PM2
   */
  async getPM2ProcessInfo() {
    return new Promise((resolve) => {
      const { exec } = require('child_process');
      
      exec('pm2 jlist', (error, stdout) => {
        if (error) {
          resolve(null);
          return;
        }
        
        try {
          const processes = JSON.parse(stdout);
          const targetProcess = processes.find(p => p.name === this.config.targetProcess);
          
          if (targetProcess && targetProcess.monit) {
            resolve({
              pid: targetProcess.pid,
              memoryMB: Math.round(targetProcess.monit.memory / 1024 / 1024),
              cpuPercent: targetProcess.monit.cpu,
              uptime: targetProcess.pm2_env.pm_uptime
            });
          } else {
            resolve(null);
          }
        } catch (parseError) {
          resolve(null);
        }
      });
    });
  }
  
  /**
   * Get process info by name (fallback method)
   */
  async getProcessInfoByName() {
    return new Promise((resolve) => {
      const { exec } = require('child_process');
      
      // Use ps to find Node.js processes
      exec('ps aux | grep node', (error, stdout) => {
        if (error) {
          resolve(null);
          return;
        }
        
        const lines = stdout.split('\\n');
        const targetLine = lines.find(line => line.includes('next') || line.includes(this.config.targetProcess));
        
        if (targetLine) {
          const parts = targetLine.trim().split(/\\s+/);
          const memoryKB = parseInt(parts[5]) || 0;
          const memoryMB = Math.round(memoryKB / 1024);
          
          resolve({
            pid: parseInt(parts[1]),
            memoryMB,
            cpuPercent: parseFloat(parts[2]) || 0,
            uptime: null
          });
        } else {
          resolve(null);
        }
      });
    });
  }
  
  /**
   * Trigger garbage collection for target process
   */
  async triggerGarbageCollection(processInfo) {
    try {
      this.log('Triggering garbage collection', { pid: processInfo.pid });
      
      // Try PM2 custom action first
      const { exec } = require('child_process');
      
      return new Promise((resolve) => {
        exec(`pm2 trigger ${this.config.targetProcess} force_gc`, (error) => {
          if (error) {
            this.log('Failed to trigger GC via PM2', { error: error.message });
          } else {
            this.log('Garbage collection triggered successfully');
          }
          resolve();
        });
      });
      
    } catch (error) {
      this.log('Error triggering garbage collection', { error: error.message });
    }
  }
  
  /**
   * Trigger process restart
   */
  async triggerProcessRestart(processInfo) {
    try {
      this.log('Triggering process restart due to high memory usage', {
        pid: processInfo.pid,
        memory: `${processInfo.memoryMB}MB`
      });
      
      const { exec } = require('child_process');
      
      return new Promise((resolve) => {
        exec(`pm2 restart ${this.config.targetProcess}`, (error, stdout) => {
          if (error) {
            this.log('Failed to restart process via PM2', { error: error.message });
          } else {
            this.log('Process restart triggered successfully', { output: stdout });
            this.consecutiveHighMemoryCount = 0; // Reset counter after restart
          }
          resolve();
        });
      });
      
    } catch (error) {
      this.log('Error triggering process restart', { error: error.message });
    }
  }
  
  /**
   * Ensure logs directory exists
   */
  ensureLogsDirectory() {
    const logsDir = path.dirname(this.config.logFile);
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }
  }
  
  /**
   * Log message with timestamp
   */
  log(message, data = null) {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      message,
      ...(data && { data })
    };
    
    // Log to console
    console.log(`[${timestamp}] ${message}`, data ? JSON.stringify(data, null, 2) : '');
    
    // Log to file
    try {
      this.rotateLogFileIfNeeded();
      const logLine = JSON.stringify(logEntry) + '\\n';
      fs.appendFileSync(this.config.logFile, logLine);
    } catch (error) {
      console.error('Failed to write to log file:', error.message);
    }
  }
  
  /**
   * Rotate log file if it gets too large
   */
  rotateLogFileIfNeeded() {
    try {
      if (fs.existsSync(this.config.logFile)) {
        const stats = fs.statSync(this.config.logFile);
        if (stats.size > this.config.maxLogSize) {
          const backupFile = this.config.logFile + '.old';
          fs.renameSync(this.config.logFile, backupFile);
          this.log('Log file rotated', { 
            oldSize: `${Math.round(stats.size / 1024 / 1024)}MB`,
            backupFile 
          });
        }
      }
    } catch (error) {
      console.error('Failed to rotate log file:', error.message);
    }
  }
  
  /**
   * Sleep for specified milliseconds
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  /**
   * Graceful shutdown
   */
  shutdown(signal) {
    if (this.isShuttingDown) return;
    
    this.isShuttingDown = true;
    this.log(`Memory monitor shutting down (${signal})`);
    
    setTimeout(() => {
      process.exit(0);
    }, 1000);
  }
}

// Start the memory monitor if run directly
if (require.main === module) {
  const monitor = new GhostMemoryMonitor();
  monitor.start();
}

module.exports = GhostMemoryMonitor;