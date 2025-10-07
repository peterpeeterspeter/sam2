# Ghost Mannequin Pipeline v2.1 - Stability Requirements PRD

## Executive Summary

The Ghost Mannequin Pipeline v2.1 requires critical stability improvements to address memory leaks, process crashes, and deployment failures in production environments. This PRD defines the specific technical requirements and implementation priorities to achieve industrial-grade reliability.

## Current State Analysis

### Critical Issues Identified

1. **SAM v2 Memory Accumulation**: Real Grounded-SAM processing causes 1GB+ memory accumulation per iteration
2. **Canvas Library Memory Leaks**: Node.js Canvas package leaks 20-40MB per operation without proper cleanup
3. **Installation Permission Errors**: Canvas native compilation fails during deployment
4. **Server Process Crashes**: AI processing operations cause uncaught exceptions and process termination
5. **No Static Mask Caching**: Expensive SAM processing repeats unnecessarily

### Architecture Vulnerabilities

- **No Memory Management**: Missing garbage collection triggers and buffer cleanup
- **No Process Isolation**: Single process failure crashes entire pipeline
- **No Graceful Degradation**: Hard failures instead of fallback mechanisms
- **No Resource Monitoring**: No memory/CPU usage tracking or circuit breakers

---

## Requirements Breakdown

## 1. Memory Management Requirements

### 1.1 SAM Processing Memory Cleanup

**Requirement**: Implement comprehensive memory management for Grounded-SAM operations

**Technical Specifications**:
- Explicit garbage collection after each SAM operation: `if (global.gc) global.gc()`
- Image buffer cleanup: Release Sharp and Canvas buffers immediately after use
- Memory usage monitoring: Track heap usage before/after operations
- Memory threshold triggers: Force cleanup when heap exceeds 75% of available memory

**Implementation Details**:
```typescript
// Required in app/api/ghost/route.ts after SAM operations
function cleanupMemoryAfterSAM() {
  // Clear Sharp image buffers
  if (imageProcessors.length > 0) {
    imageProcessors.forEach(processor => processor.destroy());
    imageProcessors.length = 0;
  }
  
  // Clear Canvas contexts
  if (canvasContexts.length > 0) {
    canvasContexts.forEach(ctx => ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height));
    canvasContexts.length = 0;
  }
  
  // Force garbage collection
  if (global.gc) {
    global.gc();
    console.log(`[Memory] GC completed. Heap used: ${(process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1)}MB`);
  }
}
```

**Acceptance Criteria**:
- Memory usage decreases by >90% after each SAM operation cleanup
- No memory accumulation over multiple pipeline runs
- Maximum memory usage per operation: <512MB
- Memory cleanup completes within 2 seconds

### 1.2 Canvas Memory Leak Prevention

**Requirement**: Eliminate Canvas library memory leaks through proper resource management

**Technical Specifications**:
- Canvas context destruction: Explicit cleanup of all Canvas instances
- ImageData buffer release: Clear large pixel arrays from memory
- Timeout-based cleanup: Automatic cleanup after 30 seconds of inactivity

**Implementation Details**:
```typescript
// Required in lib/ghost/segmentation.ts
class CanvasManager {
  private contexts: CanvasRenderingContext2D[] = [];
  private cleanupTimer?: NodeJS.Timeout;
  
  createCanvas(width: number, height: number): HTMLCanvasElement {
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    this.contexts.push(ctx);
    
    // Auto-cleanup after 30 seconds
    this.cleanupTimer = setTimeout(() => this.forceCleanup(), 30000);
    
    return canvas;
  }
  
  forceCleanup(): void {
    this.contexts.forEach(ctx => {
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      // Release canvas memory
      ctx.canvas.width = 0;
      ctx.canvas.height = 0;
    });
    this.contexts.length = 0;
    
    if (this.cleanupTimer) {
      clearTimeout(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }
}
```

**Acceptance Criteria**:
- Canvas memory leaks eliminated completely
- Memory usage stable over 100+ operations
- All Canvas contexts cleaned up within 30 seconds
- No lingering ImageData objects in memory

### 1.3 Process-Level Memory Monitoring

**Requirement**: Implement real-time memory monitoring with automatic restart triggers

**Technical Specifications**:
- Memory usage tracking: Monitor heap, RSS, and external memory every 10 seconds
- Automatic restart triggers: Restart process when memory exceeds 1GB
- Memory alerts: Log warnings at 512MB, 768MB thresholds
- Graceful shutdown: Complete current operations before restart

**Acceptance Criteria**:
- Memory usage tracked and logged continuously
- Process restarts automatically before hitting memory limits
- Zero data loss during memory-triggered restarts
- Memory usage reports available in logs

---

## 2. System Architecture Requirements

### 2.1 PM2 Process Management Configuration

**Requirement**: Configure PM2 for automatic process restart and resource monitoring

**Technical Specifications**:
```json
{
  "apps": [{
    "name": "ghost-pipeline",
    "script": "server.js",
    "instances": 1,
    "max_memory_restart": "1024MB",
    "min_uptime": "10s",
    "max_restarts": 5,
    "restart_delay": 4000,
    "watch": false,
    "env": {
      "NODE_ENV": "production",
      "NODE_OPTIONS": "--max-old-space-size=1536"
    },
    "error_file": "./logs/pm2-error.log",
    "out_file": "./logs/pm2-out.log",
    "log_file": "./logs/pm2-combined.log"
  }]
}
```

**Acceptance Criteria**:
- PM2 automatically restarts on memory limits
- Process uptime >99.5% over 24-hour periods
- All restarts logged with reasoning
- Zero concurrent instance conflicts

### 2.2 Static Mask Caching System

**Requirement**: Implement Redis-based caching to avoid expensive SAM reprocessing

**Technical Specifications**:
- Cache key generation: Hash of image URL + analysis parameters
- Cache storage: Store masks as compressed base64 strings
- Cache expiration: 24-hour TTL for mask data
- Cache hit optimization: 95%+ hit rate for repeated images

**Implementation Details**:
```typescript
interface MaskCacheEntry {
  maskUrl: string;
  polygons: MaskPolygon[];
  timestamp: number;
  processingTime: number;
}

class StaticMaskCache {
  private generateCacheKey(imageUrl: string, analysis: AnalysisJSON): string {
    const hashInput = `${imageUrl}:${JSON.stringify(analysis)}`;
    return crypto.createHash('sha256').update(hashInput).digest('hex');
  }
  
  async getCachedMask(imageUrl: string, analysis: AnalysisJSON): Promise<MaskCacheEntry | null> {
    const key = this.generateCacheKey(imageUrl, analysis);
    const cached = await redis.get(`mask:${key}`);
    return cached ? JSON.parse(cached) : null;
  }
  
  async cacheMask(imageUrl: string, analysis: AnalysisJSON, maskData: MaskCacheEntry): Promise<void> {
    const key = this.generateCacheKey(imageUrl, analysis);
    await redis.setex(`mask:${key}`, 86400, JSON.stringify(maskData)); // 24-hour TTL
  }
}
```

**Acceptance Criteria**:
- Cache hit rate >95% for repeated images
- SAM processing avoided when masks are cached
- Cache storage <50MB for 1000 cached masks
- Cache retrieval time <100ms

### 2.3 Graceful Degradation Framework

**Requirement**: Implement fallback mechanisms when SAM processing fails

**Technical Specifications**:
- Automatic fallback: Switch to analytical polygon generation when SAM fails
- Quality preservation: Fallback masks meet minimum quality standards
- User notification: Clear indication when fallback modes are used
- Performance tracking: Monitor fallback usage rates

**Acceptance Criteria**:
- 99.9% pipeline completion rate (including fallbacks)
- Fallback masks pass quality gates
- Fallback mode clearly logged and reported
- Processing continues without user intervention

---

## 3. Installation & Deployment Requirements

### 3.1 Canvas Installation with Proper Permissions

**Requirement**: Resolve Canvas library installation failures through proper system configuration

**Technical Specifications**:
- Build dependencies: Install cairo-dev, libjpeg-dev, libpng-dev system packages
- Permission management: Configure proper user permissions for native compilation
- Docker optimization: Pre-install native dependencies in base image
- Build-from-source fallback: Compile Canvas manually when package installation fails

**Implementation Details**:
```dockerfile
# Docker base image preparation
FROM node:18-alpine AS base
RUN apk add --no-cache \
    cairo-dev \
    jpeg-dev \
    pango-dev \
    musl-dev \
    gcc \
    g++ \
    make \
    python3

# Production installation with error handling
COPY package*.json ./
RUN npm ci --only=production || npm run build-canvas-from-source
```

**Alternative Installation Script**:
```bash
#!/bin/bash
# install-canvas-safe.sh
set -e

echo "Installing Canvas with system dependencies..."

# Install system packages
if command -v apt-get &> /dev/null; then
    sudo apt-get update
    sudo apt-get install -y libcairo2-dev libjpeg-dev libpango1.0-dev libgif-dev build-essential g++
elif command -v yum &> /dev/null; then
    sudo yum install -y cairo-devel libjpeg-turbo-devel pango-devel giflib-devel gcc-c++
elif command -v apk &> /dev/null; then
    sudo apk add --no-cache cairo-dev jpeg-dev pango-dev musl-dev gcc g++ make python3
fi

# Install Canvas with error handling
npm install canvas || {
    echo "Canvas installation failed, building from source..."
    npm install --build-from-source canvas
}

echo "Canvas installation completed successfully"
```

**Acceptance Criteria**:
- Canvas installs successfully on all supported platforms
- Installation completes within 5 minutes
- Zero permission-related installation failures
- Build-from-source fallback works automatically

### 3.2 System Dependencies for Production

**Requirement**: Document and automate all required system dependencies

**System Package Requirements**:
```yaml
ubuntu/debian:
  - libcairo2-dev
  - libjpeg-dev
  - libpango1.0-dev
  - libgif-dev
  - build-essential
  - g++

centos/rhel:
  - cairo-devel
  - libjpeg-turbo-devel
  - pango-devel
  - giflib-devel
  - gcc-c++

alpine:
  - cairo-dev
  - jpeg-dev
  - pango-dev
  - musl-dev
  - gcc
  - g++
  - make
  - python3
```

**Automated Dependency Check**:
```bash
#!/bin/bash
# check-dependencies.sh
REQUIRED_PACKAGES=("cairo-dev" "jpeg-dev" "pango-dev")
MISSING_PACKAGES=()

for package in "${REQUIRED_PACKAGES[@]}"; do
    if ! apk info -e "$package" >/dev/null 2>&1; then
        MISSING_PACKAGES+=("$package")
    fi
done

if [ ${#MISSING_PACKAGES[@]} -ne 0 ]; then
    echo "Missing required packages: ${MISSING_PACKAGES[*]}"
    echo "Run: apk add --no-cache ${MISSING_PACKAGES[*]}"
    exit 1
fi

echo "All required dependencies are installed"
```

**Acceptance Criteria**:
- All system dependencies documented and versioned
- Automated dependency checking before installation
- Cross-platform compatibility verified
- Installation process completes without manual intervention

---

## 4. Quality & Testing Requirements

### 4.1 End-to-End Pipeline Validation

**Requirement**: Comprehensive testing framework for stability validation

**Test Coverage Requirements**:
- Memory leak testing: 100 consecutive operations without memory growth
- Error recovery testing: Graceful handling of all failure scenarios
- Performance regression testing: Processing time within acceptable limits
- Integration testing: Full pipeline validation with real images

**Implementation Framework**:
```typescript
describe('Pipeline Stability Tests', () => {
  test('Memory leak prevention - 100 operations', async () => {
    const initialMemory = process.memoryUsage().heapUsed;
    
    for (let i = 0; i < 100; i++) {
      await runPipelineOperation(testImage);
      
      if (i % 10 === 0) {
        const currentMemory = process.memoryUsage().heapUsed;
        const memoryGrowth = (currentMemory - initialMemory) / 1024 / 1024;
        expect(memoryGrowth).toBeLessThan(50); // <50MB growth allowed
      }
    }
  });
  
  test('Error recovery - SAM failure handling', async () => {
    // Mock SAM failure
    jest.spyOn(samService, 'runGroundingDino').mockRejectedValue(new Error('SAM timeout'));
    
    const result = await runPipeline(testImage);
    
    expect(result.status).toBe('completed');
    expect(result.fallbackMode).toBe(true);
    expect(result.renderUrl).toBeTruthy();
  });
});
```

**Acceptance Criteria**:
- 100% test coverage for critical stability paths
- All tests pass in CI/CD environment
- Performance regression tests catch >5% slowdowns
- Memory leak tests validate cleanup effectiveness

### 4.2 Memory Monitoring and Alerting

**Requirement**: Production monitoring system with automated alerts

**Monitoring Metrics**:
- Heap memory usage (RSS, heap used, heap total)
- External memory usage (Sharp, Canvas buffers)
- Garbage collection frequency and duration
- Process restart frequency and causes

**Alert Thresholds**:
```yaml
memory_warnings:
  heap_used_mb: 512
  external_memory_mb: 256
  gc_frequency_per_min: 10

memory_critical:
  heap_used_mb: 768
  external_memory_mb: 384
  gc_pause_ms: 100

restart_triggers:
  memory_limit_mb: 1024
  consecutive_failures: 3
  error_rate_percent: 5
```

**Monitoring Implementation**:
```typescript
class MemoryMonitor {
  private metrics: Map<string, number[]> = new Map();
  
  startMonitoring(): void {
    setInterval(() => {
      const usage = process.memoryUsage();
      this.recordMetric('heap_used', usage.heapUsed);
      this.recordMetric('rss', usage.rss);
      this.recordMetric('external', usage.external);
      
      this.checkThresholds();
    }, 10000); // Every 10 seconds
  }
  
  private checkThresholds(): void {
    const heapUsedMB = this.getLatestMetric('heap_used') / 1024 / 1024;
    
    if (heapUsedMB > 768) {
      console.error(`[CRITICAL] Memory usage: ${heapUsedMB.toFixed(1)}MB`);
      this.triggerMemoryCleanup();
    } else if (heapUsedMB > 512) {
      console.warn(`[WARNING] Memory usage: ${heapUsedMB.toFixed(1)}MB`);
    }
  }
}
```

**Acceptance Criteria**:
- Memory metrics collected every 10 seconds
- Alerts triggered within 30 seconds of threshold breach
- Historical memory usage data retained for 7 days
- Integration with external monitoring systems (DataDog, CloudWatch)

### 4.3 Performance Benchmarks and Regression Testing

**Requirement**: Automated performance testing to prevent stability regressions

**Benchmark Targets**:
- Total processing time: <180 seconds (95th percentile)
- Memory usage: <512MB peak per operation
- SAM processing: <45 seconds
- Image processing: <30 seconds

**Regression Testing Framework**:
```typescript
interface PerformanceBenchmark {
  operation: string;
  target_time_ms: number;
  max_memory_mb: number;
  sample_size: number;
}

const benchmarks: PerformanceBenchmark[] = [
  {
    operation: 'full_pipeline',
    target_time_ms: 180000,
    max_memory_mb: 512,
    sample_size: 10
  },
  {
    operation: 'sam_segmentation',
    target_time_ms: 45000,
    max_memory_mb: 256,
    sample_size: 5
  }
];

class PerformanceValidator {
  async validateBenchmarks(): Promise<BenchmarkResult[]> {
    const results: BenchmarkResult[] = [];
    
    for (const benchmark of benchmarks) {
      const result = await this.runBenchmark(benchmark);
      results.push(result);
      
      if (!result.passed) {
        throw new Error(`Benchmark failed: ${benchmark.operation}`);
      }
    }
    
    return results;
  }
}
```

**Acceptance Criteria**:
- All benchmark targets met in production environment
- Performance regression tests integrated in CI/CD
- Automatic deployment blocking for failed benchmarks
- Performance trends tracked over time

---

## 5. Production Stability Requirements

### 5.1 Error Handling and Recovery Patterns

**Requirement**: Comprehensive error handling with automatic recovery

**Error Classification System**:
```typescript
enum ErrorSeverity {
  RECOVERABLE = 'recoverable',     // Retry with fallback
  DEGRADED = 'degraded',          // Continue with reduced quality
  CRITICAL = 'critical'           // Fail operation
}

interface StabilityError {
  code: string;
  severity: ErrorSeverity;
  retryStrategy?: RetryStrategy;
  fallbackAction?: FallbackAction;
}

const errorHandlingMap: Record<string, StabilityError> = {
  'SAM_TIMEOUT': {
    code: 'SAM_TIMEOUT',
    severity: ErrorSeverity.RECOVERABLE,
    retryStrategy: { maxAttempts: 2, backoffMs: 5000 },
    fallbackAction: { type: 'analytical_polygons' }
  },
  'CANVAS_MEMORY_ERROR': {
    code: 'CANVAS_MEMORY_ERROR',
    severity: ErrorSeverity.RECOVERABLE,
    fallbackAction: { type: 'force_cleanup_retry' }
  },
  'GEMINI_RATE_LIMIT': {
    code: 'GEMINI_RATE_LIMIT',
    severity: ErrorSeverity.RECOVERABLE,
    retryStrategy: { maxAttempts: 3, backoffMs: 10000 }
  }
};
```

**Acceptance Criteria**:
- 95% of errors handled gracefully without user impact
- All error types classified and handled appropriately
- Recovery strategies tested and validated
- Error rates tracked and alerted on

### 5.2 Logging and Observability

**Requirement**: Comprehensive logging for debugging and monitoring

**Structured Logging Format**:
```typescript
interface LogEntry {
  timestamp: string;
  level: 'error' | 'warn' | 'info' | 'debug';
  component: string;
  operation: string;
  sessionId: string;
  duration_ms?: number;
  memory_mb?: number;
  metadata?: Record<string, any>;
  error?: {
    code: string;
    message: string;
    stack?: string;
  };
}

class StructuredLogger {
  logOperation(component: string, operation: string, sessionId: string, metadata?: Record<string, any>): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'info',
      component,
      operation,
      sessionId,
      memory_mb: process.memoryUsage().heapUsed / 1024 / 1024,
      metadata
    };
    
    console.log(JSON.stringify(entry));
  }
}
```

**Log Retention Requirements**:
- Error logs: 30 days retention
- Performance logs: 7 days retention
- Debug logs: 24 hours retention
- System metrics: 90 days retention

**Acceptance Criteria**:
- All operations logged with consistent format
- Log aggregation and search functionality available
- Critical errors trigger immediate alerts
- Performance metrics queryable for analysis

### 5.3 Scalability and Resource Management

**Requirement**: Resource management for concurrent operations

**Concurrency Control**:
```typescript
class ResourceManager {
  private maxConcurrentOperations = 3;
  private activeOperations = 0;
  private operationQueue: Array<() => Promise<any>> = [];
  
  async executeOperation<T>(operation: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const wrappedOperation = async () => {
        this.activeOperations++;
        
        try {
          const result = await operation();
          resolve(result);
        } catch (error) {
          reject(error);
        } finally {
          this.activeOperations--;
          this.processQueue();
        }
      };
      
      if (this.activeOperations < this.maxConcurrentOperations) {
        wrappedOperation();
      } else {
        this.operationQueue.push(wrappedOperation);
      }
    });
  }
}
```

**Resource Limits**:
- Maximum concurrent operations: 3
- Memory limit per operation: 512MB
- Operation timeout: 300 seconds
- Queue size limit: 10 operations

**Acceptance Criteria**:
- System maintains stability under concurrent load
- Resource limits enforced automatically
- Queue processing maintains FIFO order
- Operations timeout gracefully

---

## Implementation Priorities

### Phase 1: Critical Stability (Week 1-2)
1. SAM memory cleanup implementation
2. Canvas memory leak prevention
3. PM2 configuration and deployment
4. Basic error handling framework

### Phase 2: Monitoring and Alerts (Week 2-3)
1. Memory monitoring system
2. Performance benchmarking
3. Structured logging implementation
4. Alert configuration

### Phase 3: Advanced Features (Week 3-4)
1. Static mask caching system
2. Graceful degradation framework
3. Comprehensive testing suite
4. Production deployment optimization

### Phase 4: Optimization and Documentation (Week 4-5)
1. Performance optimization
2. Documentation updates
3. Monitoring dashboard creation
4. Team training and handover

---

## Success Metrics

### Stability Metrics
- **Uptime**: >99.5% (target: 99.9%)
- **Memory stability**: No growth over 24-hour periods
- **Error rate**: <1% of operations (target: 0.1%)
- **Recovery rate**: >95% of errors recovered automatically

### Performance Metrics
- **Processing time**: <180s (95th percentile)
- **Memory usage**: <512MB peak per operation
- **Cache hit rate**: >95% for repeated operations
- **Queue processing**: <30s wait time

### Quality Metrics
- **Image quality**: No degradation from current levels
- **Fallback quality**: >90% of normal output quality
- **User satisfaction**: No stability-related complaints
- **SLA compliance**: 99.5% availability commitment

---

## Risk Mitigation

### Technical Risks
- **Memory management complexity**: Implement gradual rollout with extensive monitoring
- **Performance degradation**: Maintain fallback to current system during transition
- **Integration issues**: Comprehensive testing in staging environment

### Operational Risks
- **Deployment failures**: Blue-green deployment strategy
- **Data loss during restarts**: Ensure operations are idempotent
- **Third-party service dependencies**: Circuit breakers and fallback modes

### Business Risks
- **Service interruption**: Gradual rollout with instant rollback capability
- **Quality regression**: A/B testing to validate output quality
- **Cost increase**: Monitor resource usage and optimize continuously

This comprehensive PRD provides the technical specifications and implementation roadmap needed to transform the Ghost Mannequin Pipeline v2.1 from a research prototype into a production-ready, industrially stable system.