/**
 * Industrial-Grade Pipeline Stability Patterns for Ghost Mannequin Pipeline
 * Based on 2024 research findings from AutoRetouch, PhotoRobot, and Orbitvu
 * Implements production-ready stability, monitoring, and failover patterns
 */

import { EventEmitter } from 'events';
import { SAMMemoryManager } from './mask-refinement';
import { globalMaskCache, MaskGenerationParams } from './static-mask-cache';

// Pipeline stability configuration
interface StabilityConfig {
  circuitBreaker: {
    enabled: boolean;
    failureThreshold: number; // Number of failures before opening circuit
    timeout: number; // Time in ms to wait before trying again
    monitoringWindow: number; // Time window for failure counting
  };
  retry: {
    enabled: boolean;
    maxAttempts: number;
    backoffMultiplier: number;
    maxBackoffMs: number;
    retryableErrors: string[];
  };
  timeout: {
    processingTimeoutMs: number;
    healthCheckTimeoutMs: number;
    gracefulShutdownTimeoutMs: number;
  };
  monitoring: {
    enabled: boolean;
    metricsInterval: number; // How often to collect metrics
    alertThresholds: {
      errorRate: number; // Error rate percentage
      responseTime: number; // Response time in ms
      memoryUsage: number; // Memory usage in MB
      queueDepth: number; // Queue depth
    };
  };
  fallback: {
    enabled: boolean;
    useStaticMasks: boolean;
    useAnalyticalApproach: boolean;
    degradedQuality: boolean;
  };
  queue: {
    enabled: boolean;
    maxConcurrent: number; // Max concurrent operations
    maxQueueSize: number;
    priorityLevels: number;
  };
}

// Default stability configuration based on 2024 research
const DEFAULT_STABILITY_CONFIG: StabilityConfig = {
  circuitBreaker: {
    enabled: true,
    failureThreshold: 3, // Open circuit after 3 failures
    timeout: 30000, // 30 seconds
    monitoringWindow: 60000 // 1 minute window
  },
  retry: {
    enabled: true,
    maxAttempts: 2, // Limited retries to prevent cascading failures
    backoffMultiplier: 2,
    maxBackoffMs: 5000,
    retryableErrors: ['TIMEOUT', 'MEMORY_ERROR', 'TEMPORARY_FAILURE', 'SAM_PROCESSING_ERROR']
  },
  timeout: {
    processingTimeoutMs: 180000, // 3 minutes max processing time
    healthCheckTimeoutMs: 5000, // 5 seconds health check
    gracefulShutdownTimeoutMs: 15000 // 15 seconds shutdown
  },
  monitoring: {
    enabled: true,
    metricsInterval: 10000, // 10 seconds
    alertThresholds: {
      errorRate: 5.0, // 5% error rate alert
      responseTime: 300000, // 5 minutes response time alert
      memoryUsage: 400, // 400MB memory usage alert
      queueDepth: 10 // Queue depth alert
    }
  },
  fallback: {
    enabled: true,
    useStaticMasks: true,
    useAnalyticalApproach: true,
    degradedQuality: true
  },
  queue: {
    enabled: true,
    maxConcurrent: 3, // Max 3 concurrent operations
    maxQueueSize: 20,
    priorityLevels: 3
  }
};

// Circuit breaker states
enum CircuitBreakerState {
  CLOSED = 'CLOSED',     // Normal operation
  OPEN = 'OPEN',         // Circuit is open, requests fail fast
  HALF_OPEN = 'HALF_OPEN' // Testing if service is back
}

// Operation priority levels
enum OperationPriority {
  LOW = 0,
  NORMAL = 1,
  HIGH = 2
}

// Pipeline metrics
interface PipelineMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  currentMemoryUsage: number;
  currentQueueDepth: number;
  circuitBreakerState: CircuitBreakerState;
  lastErrorTime: number | null;
  healthStatus: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY';
}

// Queued operation
interface QueuedOperation {
  id: string;
  priority: OperationPriority;
  operation: () => Promise<any>;
  resolve: (value: any) => void;
  reject: (error: any) => void;
  timestamp: number;
  retryCount: number;
  timeout: NodeJS.Timeout | null;
}

/**
 * Industrial-Grade Pipeline Stability Manager
 * Implements circuit breaker, retry logic, queue management, and monitoring
 */
export class PipelineStabilityManager extends EventEmitter {
  private config: StabilityConfig;
  private metrics: PipelineMetrics;
  private circuitBreakerState: CircuitBreakerState = CircuitBreakerState.CLOSED;
  private failures: number[] = []; // Timestamps of recent failures
  private operationQueue: QueuedOperation[] = [];
  private activeOperations: Set<string> = new Set();
  private metricsInterval: NodeJS.Timeout | null = null;
  private isShuttingDown: boolean = false;

  constructor(config?: Partial<StabilityConfig>) {
    super();
    this.config = { ...DEFAULT_STABILITY_CONFIG, ...config };
    
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      currentMemoryUsage: 0,
      currentQueueDepth: 0,
      circuitBreakerState: CircuitBreakerState.CLOSED,
      lastErrorTime: null,
      healthStatus: 'HEALTHY'
    };

    this.startMetricsCollection();
    this.setupGracefulShutdown();
    
    console.log('[PipelineStability] Industrial-grade stability manager initialized');
    console.log(`[PipelineStability] Circuit breaker: ${this.config.circuitBreaker.enabled ? 'enabled' : 'disabled'}`);
    console.log(`[PipelineStability] Max concurrent operations: ${this.config.queue.maxConcurrent}`);
  }

  /**
   * Execute operation with full stability patterns
   */
  async executeWithStability<T>(
    operationName: string,
    operation: () => Promise<T>,
    priority: OperationPriority = OperationPriority.NORMAL,
    retryable: boolean = true
  ): Promise<T> {
    const operationId = `${operationName}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    console.log(`[PipelineStability] Executing operation: ${operationName} (ID: ${operationId})`);
    
    this.metrics.totalRequests++;
    
    // Circuit breaker check
    if (this.config.circuitBreaker.enabled && this.isCircuitOpen()) {
      const error = new Error(`Circuit breaker is OPEN for operation: ${operationName}`);
      this.recordFailure(operationId, error);
      throw error;
    }

    // Queue management
    if (this.config.queue.enabled) {
      return this.queueOperation(operationId, operationName, operation, priority, retryable);
    } else {
      return this.executeOperation(operationId, operationName, operation, retryable);
    }
  }

  /**
   * Execute operation with retry logic and monitoring
   */
  private async executeOperation<T>(
    operationId: string,
    operationName: string,
    operation: () => Promise<T>,
    retryable: boolean,
    attemptNumber: number = 1
  ): Promise<T> {
    const startTime = Date.now();
    
    try {
      // Add operation to active set
      this.activeOperations.add(operationId);
      
      // Memory check before operation
      await SAMMemoryManager.checkMemoryUsage();
      
      // Execute with timeout
      const result = await this.executeWithTimeout(operation, this.config.timeout.processingTimeoutMs);
      
      // Record success
      this.recordSuccess(operationId, Date.now() - startTime);
      
      return result;
      
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`[PipelineStability] Operation ${operationName} failed (attempt ${attemptNumber}):`, error);
      
      // Check if error is retryable
      const isRetryableError = retryable && this.isRetryableError(error);
      const canRetry = this.config.retry.enabled && 
                      attemptNumber < this.config.retry.maxAttempts && 
                      isRetryableError;
      
      if (canRetry) {
        const backoffMs = Math.min(
          this.config.retry.backoffMultiplier ** (attemptNumber - 1) * 1000,
          this.config.retry.maxBackoffMs
        );
        
        console.log(`[PipelineStability] Retrying operation ${operationName} in ${backoffMs}ms (attempt ${attemptNumber + 1})`);
        
        await this.sleep(backoffMs);
        return this.executeOperation(operationId, operationName, operation, retryable, attemptNumber + 1);
        
      } else {
        // No more retries, record failure and try fallback
        this.recordFailure(operationId, error);
        
        if (this.config.fallback.enabled) {
          console.log(`[PipelineStability] Attempting fallback for operation: ${operationName}`);
          const fallbackResult = await this.attemptFallback(operationName, error);
          
          if (fallbackResult !== null) {
            console.log(`[PipelineStability] Fallback successful for operation: ${operationName}`);
            this.recordSuccess(operationId, duration);
            return fallbackResult;
          }
        }
        
        throw error;
      }
      
    } finally {
      // Remove from active operations
      this.activeOperations.delete(operationId);
    }
  }

  /**
   * Queue operation for execution
   */
  private async queueOperation<T>(
    operationId: string,
    operationName: string,
    operation: () => Promise<T>,
    priority: OperationPriority,
    retryable: boolean
  ): Promise<T> {
    
    // Check queue capacity
    if (this.operationQueue.length >= this.config.queue.maxQueueSize) {
      const error = new Error(`Queue is full. Cannot queue operation: ${operationName}`);
      this.recordFailure(operationId, error);
      throw error;
    }

    return new Promise<T>((resolve, reject) => {
      const queuedOperation: QueuedOperation = {
        id: operationId,
        priority,
        operation: () => this.executeOperation(operationId, operationName, operation, retryable),
        resolve,
        reject,
        timestamp: Date.now(),
        retryCount: 0,
        timeout: null
      };

      // Set timeout for queued operation
      queuedOperation.timeout = setTimeout(() => {
        this.removeFromQueue(operationId);
        reject(new Error(`Operation ${operationName} timed out in queue`));
      }, this.config.timeout.processingTimeoutMs);

      // Insert into priority queue
      this.insertIntoQueue(queuedOperation);
      
      console.log(`[PipelineStability] Queued operation: ${operationName} (priority: ${priority}, queue depth: ${this.operationQueue.length})`);
      
      // Process queue
      this.processQueue();
    });
  }

  /**
   * Process operations from queue
   */
  private async processQueue(): Promise<void> {
    // Check if we can process more operations
    if (this.activeOperations.size >= this.config.queue.maxConcurrent) {
      return;
    }

    // Get next operation from queue
    const nextOperation = this.operationQueue.shift();
    if (!nextOperation) {
      return;
    }

    // Clear timeout
    if (nextOperation.timeout) {
      clearTimeout(nextOperation.timeout);
    }

    try {
      const result = await nextOperation.operation();
      nextOperation.resolve(result);
    } catch (error) {
      nextOperation.reject(error);
    }

    // Continue processing queue
    if (this.operationQueue.length > 0) {
      setImmediate(() => this.processQueue());
    }
  }

  /**
   * Insert operation into priority queue
   */
  private insertIntoQueue(operation: QueuedOperation): void {
    // Find insertion point based on priority
    let insertIndex = this.operationQueue.length;
    
    for (let i = 0; i < this.operationQueue.length; i++) {
      if (operation.priority > this.operationQueue[i].priority) {
        insertIndex = i;
        break;
      }
    }
    
    this.operationQueue.splice(insertIndex, 0, operation);
  }

  /**
   * Remove operation from queue
   */
  private removeFromQueue(operationId: string): void {
    const index = this.operationQueue.findIndex(op => op.id === operationId);
    if (index !== -1) {
      const operation = this.operationQueue[index];
      if (operation.timeout) {
        clearTimeout(operation.timeout);
      }
      this.operationQueue.splice(index, 1);
    }
  }

  /**
   * Execute operation with timeout
   */
  private async executeWithTimeout<T>(
    operation: () => Promise<T>,
    timeoutMs: number
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Operation timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      operation()
        .then(result => {
          clearTimeout(timeout);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timeout);
          reject(error);
        });
    });
  }

  /**
   * Attempt fallback strategies
   */
  private async attemptFallback(operationName: string, originalError: any): Promise<any> {
    try {
      // Flash generation specific fallback - MUST return URL string
      if (operationName.includes('flash_generation') || operationName.includes('generation')) {
        console.log('[PipelineStability] Attempting Flash generation fallback...');
        
        const { ensureFallbackUrl, generateGhostMannequinFallback } = await import('@/lib/utils/fallback-storage');
        
        // Generate fallback ghost mannequin image
        const fallbackDataUrl = generateGhostMannequinFallback('top');
        
        // Persist to storage and get URL
        const fallbackUrl = await ensureFallbackUrl(fallbackDataUrl, 'pipeline-fallback');
        
        console.log(`[PipelineStability] Flash fallback URL generated: ${fallbackUrl}`);
        
        return fallbackUrl; // Return URL string directly, not an object
      }

      // Static mask fallback
      if (this.config.fallback.useStaticMasks && operationName.includes('mask')) {
        console.log('[PipelineStability] Attempting static mask fallback...');
        
        const maskParams: MaskGenerationParams = {
          garmentType: 'top',
          necklineStyle: 'crew',
          sleeveConfiguration: 'short',
          silhouetteType: 'fitted',
          imageSize: { width: 512, height: 512 }
        };
        
        const cachedMask = await globalMaskCache.getCachedMask(maskParams);
        if (cachedMask) {
          return {
            maskDataUrl: cachedMask.maskDataUrl,
            source: 'static_fallback',
            quality: 'degraded'
          };
        }
      }

      // Analytical approach fallback
      if (this.config.fallback.useAnalyticalApproach) {
        console.log('[PipelineStability] Attempting analytical fallback...');
        
        return {
          polygons: [{
            name: 'garment' as const,
            pts: [[100, 100], [400, 100], [400, 400], [100, 400]] as [number, number][],
            isHole: false
          }],
          source: 'analytical_fallback',
          quality: 'degraded'
        };
      }

      // Degraded quality fallback
      if (this.config.fallback.degradedQuality) {
        console.log('[PipelineStability] Providing degraded quality result...');
        
        return {
          result: 'degraded',
          source: 'quality_fallback',
          quality: 'degraded',
          originalError: originalError.message
        };
      }

      return null;
      
    } catch (fallbackError) {
      console.error('[PipelineStability] Fallback strategy failed:', fallbackError);
      return null;
    }
  }

  /**
   * Check if error is retryable
   */
  private isRetryableError(error: any): boolean {
    if (!error) return false;
    
    const errorMessage = error.message || error.toString();
    
    return this.config.retry.retryableErrors.some(retryableError => 
      errorMessage.includes(retryableError)
    );
  }

  /**
   * Record successful operation
   */
  private recordSuccess(operationId: string, duration: number): void {
    this.metrics.successfulRequests++;
    this.updateAverageResponseTime(duration);
    
    // Update circuit breaker state
    if (this.circuitBreakerState === CircuitBreakerState.HALF_OPEN) {
      this.circuitBreakerState = CircuitBreakerState.CLOSED;
      console.log('[PipelineStability] Circuit breaker closed - service recovered');
    }
    
    console.log(`[PipelineStability] Operation ${operationId} completed successfully (${duration}ms)`);
  }

  /**
   * Record failed operation
   */
  private recordFailure(operationId: string, error: any): void {
    this.metrics.failedRequests++;
    this.metrics.lastErrorTime = Date.now();
    
    // Record failure timestamp for circuit breaker
    const now = Date.now();
    this.failures.push(now);
    
    // Clean up old failures outside monitoring window
    const cutoffTime = now - this.config.circuitBreaker.monitoringWindow;
    this.failures = this.failures.filter(timestamp => timestamp > cutoffTime);
    
    // Check if circuit should open
    if (this.config.circuitBreaker.enabled && 
        this.failures.length >= this.config.circuitBreaker.failureThreshold &&
        this.circuitBreakerState === CircuitBreakerState.CLOSED) {
      
      this.openCircuitBreaker();
    }
    
    console.error(`[PipelineStability] Operation ${operationId} failed:`, error.message);
    
    // Emit failure event
    this.emit('operationFailure', { operationId, error, timestamp: now });
  }

  /**
   * Open circuit breaker
   */
  private openCircuitBreaker(): void {
    this.circuitBreakerState = CircuitBreakerState.OPEN;
    console.warn('[PipelineStability] Circuit breaker OPENED - failing fast');
    
    // Set timeout to try half-open state
    setTimeout(() => {
      if (this.circuitBreakerState === CircuitBreakerState.OPEN) {
        this.circuitBreakerState = CircuitBreakerState.HALF_OPEN;
        console.log('[PipelineStability] Circuit breaker HALF-OPEN - testing service recovery');
      }
    }, this.config.circuitBreaker.timeout);
    
    // Emit circuit breaker event
    this.emit('circuitBreakerOpen', { timestamp: Date.now() });
  }

  /**
   * Check if circuit breaker is open
   */
  private isCircuitOpen(): boolean {
    return this.circuitBreakerState === CircuitBreakerState.OPEN;
  }

  /**
   * Update average response time
   */
  private updateAverageResponseTime(duration: number): void {
    const totalOperations = this.metrics.successfulRequests;
    this.metrics.averageResponseTime = 
      ((this.metrics.averageResponseTime * (totalOperations - 1)) + duration) / totalOperations;
  }

  /**
   * Start metrics collection
   */
  private startMetricsCollection(): void {
    if (!this.config.monitoring.enabled) return;
    
    this.metricsInterval = setInterval(() => {
      this.collectMetrics();
      this.checkAlertThresholds();
    }, this.config.monitoring.metricsInterval);
  }

  /**
   * Collect current metrics
   */
  private collectMetrics(): void {
    // Update current metrics
    this.metrics.currentMemoryUsage = SAMMemoryManager.getMemoryStats().heapUsed || 0;
    this.metrics.currentQueueDepth = this.operationQueue.length;
    this.metrics.circuitBreakerState = this.circuitBreakerState;
    
    // Calculate health status
    const errorRate = this.metrics.totalRequests > 0 ? 
      (this.metrics.failedRequests / this.metrics.totalRequests) * 100 : 0;
    
    if (errorRate > this.config.monitoring.alertThresholds.errorRate || 
        this.circuitBreakerState === CircuitBreakerState.OPEN) {
      this.metrics.healthStatus = 'UNHEALTHY';
    } else if (errorRate > this.config.monitoring.alertThresholds.errorRate / 2 ||
               this.circuitBreakerState === CircuitBreakerState.HALF_OPEN) {
      this.metrics.healthStatus = 'DEGRADED';
    } else {
      this.metrics.healthStatus = 'HEALTHY';
    }
  }

  /**
   * Check alert thresholds
   */
  private checkAlertThresholds(): void {
    const thresholds = this.config.monitoring.alertThresholds;
    
    // Error rate alert
    const errorRate = this.metrics.totalRequests > 0 ? 
      (this.metrics.failedRequests / this.metrics.totalRequests) * 100 : 0;
    
    if (errorRate > thresholds.errorRate) {
      this.emit('alert', {
        type: 'HIGH_ERROR_RATE',
        value: errorRate,
        threshold: thresholds.errorRate,
        timestamp: Date.now()
      });
    }
    
    // Response time alert
    if (this.metrics.averageResponseTime > thresholds.responseTime) {
      this.emit('alert', {
        type: 'HIGH_RESPONSE_TIME',
        value: this.metrics.averageResponseTime,
        threshold: thresholds.responseTime,
        timestamp: Date.now()
      });
    }
    
    // Memory usage alert
    if (this.metrics.currentMemoryUsage > thresholds.memoryUsage) {
      this.emit('alert', {
        type: 'HIGH_MEMORY_USAGE',
        value: this.metrics.currentMemoryUsage,
        threshold: thresholds.memoryUsage,
        timestamp: Date.now()
      });
    }
    
    // Queue depth alert
    if (this.metrics.currentQueueDepth > thresholds.queueDepth) {
      this.emit('alert', {
        type: 'HIGH_QUEUE_DEPTH',
        value: this.metrics.currentQueueDepth,
        threshold: thresholds.queueDepth,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): PipelineMetrics {
    this.collectMetrics();
    return { ...this.metrics };
  }

  /**
   * Reset circuit breaker and metrics (for testing and recovery)
   */
  resetCircuitBreaker(): void {
    console.log('[PipelineStability] Manually resetting circuit breaker and metrics');
    
    // Reset circuit breaker state
    this.circuitBreakerState = CircuitBreakerState.CLOSED;
    
    // Clear failure history
    this.failures = [];
    
    // Reset metrics to clean state
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      currentMemoryUsage: process.memoryUsage().heapUsed / 1024 / 1024,
      currentQueueDepth: this.operationQueue.length,
      circuitBreakerState: CircuitBreakerState.CLOSED,
      lastErrorTime: null,
      healthStatus: 'HEALTHY'
    };
    
    console.log('[PipelineStability] Circuit breaker reset to CLOSED, metrics cleared');
  }

  /**
   * Health check endpoint
   */
  async healthCheck(): Promise<{
    status: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY';
    metrics: PipelineMetrics;
    timestamp: number;
  }> {
    const metrics = this.getMetrics();
    
    return {
      status: metrics.healthStatus,
      metrics,
      timestamp: Date.now()
    };
  }

  /**
   * Setup graceful shutdown
   */
  private setupGracefulShutdown(): void {
    const shutdownHandler = async (signal: string) => {
      if (this.isShuttingDown) return;
      
      console.log(`[PipelineStability] Received ${signal}, starting graceful shutdown...`);
      this.isShuttingDown = true;
      
      // Stop accepting new operations
      if (this.metricsInterval) {
        clearInterval(this.metricsInterval);
      }
      
      // Wait for active operations to complete
      const shutdownStart = Date.now();
      while (this.activeOperations.size > 0 && 
             Date.now() - shutdownStart < this.config.timeout.gracefulShutdownTimeoutMs) {
        console.log(`[PipelineStability] Waiting for ${this.activeOperations.size} active operations...`);
        await this.sleep(1000);
      }
      
      if (this.activeOperations.size > 0) {
        console.warn(`[PipelineStability] Forced shutdown - ${this.activeOperations.size} operations still active`);
      }
      
      console.log('[PipelineStability] Graceful shutdown completed');
      process.exit(0);
    };

    process.on('SIGTERM', () => shutdownHandler('SIGTERM'));
    process.on('SIGINT', () => shutdownHandler('SIGINT'));
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Global pipeline stability manager instance
 */
export const globalStabilityManager = new PipelineStabilityManager();

/**
 * Convenience wrapper for stable operation execution
 */
export async function executeWithStability<T>(
  operationName: string,
  operation: () => Promise<T>,
  priority: OperationPriority = OperationPriority.NORMAL
): Promise<T> {
  return globalStabilityManager.executeWithStability(operationName, operation, priority);
}

// Export types and enums
export { OperationPriority, CircuitBreakerState };
export type { StabilityConfig, PipelineMetrics };