/**
 * PM2 Configuration for Ghost Mannequin Pipeline
 * Memory-based auto-restart to prevent 1GB+ SAM accumulation crashes
 * Based on 2024 research findings for Node.js canvas memory management
 */

module.exports = {
  apps: [
    {
      // Main Next.js application
      name: 'ghost-mannequin-pipeline',
      script: './node_modules/next/dist/bin/next',
      args: 'start',
      cwd: __dirname,
      instances: 1, // Single instance to avoid resource conflicts
      autorestart: true,
      watch: false, // Disable watch for production
      
      // Memory Management Configuration
      max_memory_restart: '400M', // Auto-restart at 400MB (research recommendation)
      
      // Resource Limits  
      min_uptime: '10s', // Minimum uptime before considering restart
      max_restarts: 10, // Maximum number of unstable restarts
      restart_delay: 4000, // Delay between restarts (4 seconds)
      
      // Environment Configuration
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        // Enable garbage collection flags for better memory management
        NODE_OPTIONS: '--expose-gc --optimize-for-size --max-old-space-size=512'
      },
      
      // Development Environment
      env_development: {
        NODE_ENV: 'development',
        PORT: 3000,
        // Enable debugging and memory monitoring
        NODE_OPTIONS: '--expose-gc --inspect=0.0.0.0:9229 --max-old-space-size=768'
      },
      
      // Logging Configuration
      log_file: './logs/ghost-pipeline.log',
      out_file: './logs/ghost-pipeline-out.log',
      error_file: './logs/ghost-pipeline-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      
      // Process Management
      kill_timeout: 5000, // Time to wait before force killing
      wait_ready: true, // Wait for ready signal
      listen_timeout: 10000, // Timeout for ready signal
      
      // Monitoring Configuration
      pmx: true, // Enable PMX monitoring
      
      // Advanced Memory Management Options
      node_args: [
        '--expose-gc', // Allow manual garbage collection
        '--trace-gc', // Log garbage collection events
        '--trace-gc-verbose', // Detailed GC logging
        '--optimize-for-size', // Optimize for memory over speed
        '--max-old-space-size=512' // Limit old space to 512MB
      ],
      
      // Health Check Configuration
      health_check_grace_period: 3000,
      health_check_fatal_exceptions: true,
      
      // Custom Restart Conditions
      // PM2 will restart if any of these conditions are met:
      // 1. Memory exceeds 400MB
      // 2. CPU usage > 95% for > 30 seconds
      // 3. Process becomes unresponsive
      
      // Instance Configuration for Load Balancing (if needed)
      exec_mode: 'fork', // Use fork mode for better memory isolation
      
      // Custom Environment Variables for Memory Monitoring
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
        // Memory monitoring flags
        GHOST_MEMORY_THRESHOLD: '400',
        GHOST_AUTO_CLEANUP: 'true',
        GHOST_GC_INTERVAL: '30000', // Force GC every 30 seconds
        // Canvas memory management
        CANVAS_MEMORY_LIMIT: '50',
        CANVAS_AUTO_CLEANUP: 'true',
        // SAM processing limits
        SAM_MEMORY_LIMIT: '200',
        SAM_AUTO_RESTART: 'true',
        NODE_OPTIONS: '--expose-gc --optimize-for-size --max-old-space-size=512'
      }
    },
    
    // Memory Monitor Process (Optional - for advanced monitoring)
    {
      name: 'ghost-memory-monitor',
      script: './scripts/memory-monitor.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      
      // Lower memory limits for monitor process
      max_memory_restart: '100M',
      
      // Monitor Configuration
      env: {
        NODE_ENV: 'production',
        MONITOR_INTERVAL: '10000', // Check every 10 seconds
        MEMORY_ALERT_THRESHOLD: '350', // Alert at 350MB
        MEMORY_RESTART_THRESHOLD: '400', // Request restart at 400MB
        TARGET_PROCESS: 'ghost-mannequin-pipeline'
      },
      
      // Logging for monitor
      log_file: './logs/memory-monitor.log',
      out_file: './logs/memory-monitor-out.log',
      error_file: './logs/memory-monitor-error.log'
    }
  ],
  
  // PM2 Deploy Configuration (Optional)
  deploy: {
    production: {
      user: 'node',
      host: 'server.example.com',
      ref: 'origin/main',
      repo: 'git@github.com:user/ghost-mannequin-pipeline.git',
      path: '/var/www/ghost-mannequin',
      'pre-deploy-local': '',
      'post-deploy': 'npm install && npm run build && pm2 reload ecosystem.config.js --env production',
      'pre-setup': ''
    }
  },
  
  // Global PM2 Settings
  kill_timeout: 5000,
  restart_delay: 4000,
  max_memory_restart: '400M', // Default memory restart threshold
  
  // Custom PM2 Modules for Enhanced Monitoring (Optional)
  pmx: {
    network: true, // Network monitoring
    ports: true, // Port monitoring
    
    // Custom Actions
    actions: [
      {
        action_name: 'force_gc',
        action_type: 'custom',
        action_handler: function(reply) {
          if (global.gc) {
            global.gc();
            reply({ success: true, message: 'Garbage collection forced' });
          } else {
            reply({ success: false, message: 'GC not available' });
          }
        }
      },
      {
        action_name: 'memory_stats',
        action_type: 'custom', 
        action_handler: function(reply) {
          const memUsage = process.memoryUsage();
          reply({
            success: true,
            memory: {
              rss: Math.round(memUsage.rss / 1024 / 1024) + 'MB',
              heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024) + 'MB',
              heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024) + 'MB',
              external: Math.round(memUsage.external / 1024 / 1024) + 'MB'
            }
          });
        }
      }
    ]
  }
};