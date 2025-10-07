#!/bin/bash

# Canvas Installation Fix Script for Ghost Mannequin Pipeline
# Based on 2024 research findings for Node.js canvas permission issues
# Addresses: NVM setup, system dependencies, build-from-source fallback

set -e  # Exit on any error

echo "🔧 Ghost Mannequin Pipeline - Canvas Installation Fix"
echo "================================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Log function
log() {
    echo -e "${BLUE}[$(date '+%H:%M:%S')]${NC} $1"
}

warn() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

# Check if running as root (not recommended)
if [[ $EUID -eq 0 ]]; then
    error "Do not run this script as root/sudo. Use NVM for better permission management."
    exit 1
fi

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to detect OS
detect_os() {
    if [[ "$OSTYPE" == "darwin"* ]]; then
        echo "macos"
    elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
        echo "linux"
    else
        echo "unknown"
    fi
}

OS=$(detect_os)
log "Detected OS: $OS"

# Step 1: Check Node.js installation method
log "Step 1: Checking Node.js installation method"

if command_exists nvm; then
    success "NVM is installed ✅"
    NVM_INSTALLED=true
elif [ -s "$HOME/.nvm/nvm.sh" ]; then
    success "NVM is available but not loaded ✅"
    # Source NVM
    export NVM_DIR="$HOME/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
    [ -s "$NVM_DIR/bash_completion" ] && \. "$NVM_DIR/bash_completion"
    NVM_INSTALLED=true
else
    warn "NVM not found. Installing NVM for better permission management..."
    
    # Install NVM (recommended approach from research)
    curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
    
    # Source NVM
    export NVM_DIR="$HOME/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
    [ -s "$NVM_DIR/bash_completion" ] && \. "$NVM_DIR/bash_completion"
    
    if command_exists nvm; then
        success "NVM installed successfully ✅"
        NVM_INSTALLED=true
    else
        error "Failed to install NVM"
        NVM_INSTALLED=false
    fi
fi

# Step 2: Install/Update Node.js via NVM if available
if [ "$NVM_INSTALLED" = true ]; then
    log "Step 2: Setting up Node.js via NVM"
    
    # Install latest LTS Node.js
    nvm install --lts
    nvm use --lts
    nvm alias default lts/*
    
    NODE_VERSION=$(node --version)
    success "Node.js $NODE_VERSION installed via NVM ✅"
else
    log "Step 2: Using existing Node.js installation"
    
    if command_exists node; then
        NODE_VERSION=$(node --version)
        log "Node.js $NODE_VERSION found"
        
        # Check if using global npm (potential permission issues)
        NPM_PREFIX=$(npm config get prefix)
        if [[ "$NPM_PREFIX" == "/usr/local" ]] || [[ "$NPM_PREFIX" == "/usr" ]]; then
            warn "Node.js installed globally - may cause permission issues"
            warn "Consider using NVM for better permission management"
        fi
    else
        error "Node.js not found. Please install Node.js first."
        exit 1
    fi
fi

# Step 3: Install system dependencies
log "Step 3: Installing system dependencies"

if [[ "$OS" == "macos" ]]; then
    # macOS dependencies
    if command_exists brew; then
        log "Installing macOS dependencies via Homebrew..."
        
        # Install required dependencies for canvas
        brew install pkg-config cairo pango libpng jpeg giflib librsvg pixman
        
        success "macOS dependencies installed ✅"
    else
        warn "Homebrew not found. Installing Homebrew..."
        /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
        
        if command_exists brew; then
            brew install pkg-config cairo pango libpng jpeg giflib librsvg pixman
            success "macOS dependencies installed ✅"
        else
            error "Failed to install Homebrew"
        fi
    fi
    
elif [[ "$OS" == "linux" ]]; then
    # Linux dependencies
    log "Installing Linux dependencies..."
    
    if command_exists apt-get; then
        # Ubuntu/Debian
        sudo apt-get update
        sudo apt-get install -y build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev
        success "Ubuntu/Debian dependencies installed ✅"
        
    elif command_exists yum; then
        # CentOS/RHEL
        sudo yum groupinstall -y "Development Tools"
        sudo yum install -y cairo-devel pango-devel libjpeg-turbo-devel giflib-devel librsvg2-devel
        success "CentOS/RHEL dependencies installed ✅"
        
    elif command_exists dnf; then
        # Fedora
        sudo dnf groupinstall -y "Development Tools"
        sudo dnf install -y cairo-devel pango-devel libjpeg-turbo-devel giflib-devel librsvg2-devel
        success "Fedora dependencies installed ✅"
        
    else
        warn "Package manager not detected. Please install build dependencies manually:"
        echo "  - build-essential (or Development Tools)"
        echo "  - libcairo2-dev (cairo-devel)"
        echo "  - libpango1.0-dev (pango-devel)"
        echo "  - libjpeg-dev (libjpeg-turbo-devel)"
        echo "  - libgif-dev (giflib-devel)"
        echo "  - librsvg2-dev (librsvg2-devel)"
    fi
fi

# Step 4: Create necessary directories with correct permissions
log "Step 4: Creating directories with correct permissions"

# Create cache directory
CACHE_DIR="$(pwd)/cache"
mkdir -p "$CACHE_DIR/static-masks"
chmod 755 "$CACHE_DIR"
chmod 755 "$CACHE_DIR/static-masks"
success "Cache directories created ✅"

# Create logs directory
LOGS_DIR="$(pwd)/logs"
mkdir -p "$LOGS_DIR"
chmod 755 "$LOGS_DIR"
success "Logs directory created ✅"

# Create scripts directory if it doesn't exist
SCRIPTS_DIR="$(pwd)/scripts"
mkdir -p "$SCRIPTS_DIR"
chmod 755 "$SCRIPTS_DIR"
success "Scripts directory verified ✅"

# Step 5: Install/Fix Canvas package
log "Step 5: Installing Canvas package"

# Remove existing node_modules and package-lock.json if they exist
if [ -d "node_modules" ]; then
    warn "Removing existing node_modules to ensure clean installation..."
    rm -rf node_modules
fi

if [ -f "package-lock.json" ]; then
    warn "Removing package-lock.json to avoid conflicts..."
    rm -f package-lock.json
fi

if [ -f "yarn.lock" ]; then
    warn "Removing yarn.lock to avoid conflicts..."
    rm -f yarn.lock
fi

# Install dependencies
log "Installing npm dependencies..."
npm install

# Check if canvas installation succeeded
if npm list canvas >/dev/null 2>&1; then
    success "Canvas package installed successfully ✅"
else
    warn "Canvas installation may have failed. Attempting build-from-source..."
    
    # Navigate to canvas directory and build from source (research recommendation)
    if [ -d "node_modules/canvas" ]; then
        cd node_modules/canvas
        log "Building canvas from source..."
        npm run install --build-from-source
        cd ../..
        
        if npm list canvas >/dev/null 2>&1; then
            success "Canvas built from source successfully ✅"
        else
            error "Canvas build from source failed"
        fi
    else
        error "Canvas package not found in node_modules"
    fi
fi

# Step 6: Test canvas functionality
log "Step 6: Testing Canvas functionality"

# Create a simple test script
cat > test-canvas.js << 'EOF'
#!/usr/bin/env node

const { createCanvas } = require('canvas');

try {
  console.log('Testing Canvas functionality...');
  
  // Create a simple canvas
  const canvas = createCanvas(200, 200);
  const ctx = canvas.getContext('2d');
  
  // Draw a simple shape
  ctx.fillStyle = '#FF0000';
  ctx.fillRect(50, 50, 100, 100);
  
  // Try to get buffer (this often fails if canvas isn't properly installed)
  const buffer = canvas.toBuffer('image/png');
  
  console.log('✅ Canvas test passed!');
  console.log(`✅ Created ${buffer.length} byte PNG buffer`);
  
  // Test canvas context destruction (memory management)
  if (typeof ctx.destroy === 'function') {
    ctx.destroy();
    console.log('✅ Canvas context cleanup available');
  } else {
    console.log('⚠️  Canvas context cleanup not available (may cause memory leaks)');
  }
  
  process.exit(0);
  
} catch (error) {
  console.error('❌ Canvas test failed:', error.message);
  console.error('   This indicates Canvas is not properly installed');
  process.exit(1);
}
EOF

chmod +x test-canvas.js

# Run the test
if node test-canvas.js; then
    success "Canvas functionality test passed ✅"
    # Clean up test file
    rm test-canvas.js
else
    error "Canvas functionality test failed"
    warn "Canvas may not be properly installed"
    # Keep test file for debugging
    log "Test file kept as 'test-canvas.js' for debugging"
fi

# Step 7: Set up memory management environment
log "Step 7: Setting up memory management environment"

# Create .env file with memory management settings if it doesn't exist
if [ ! -f ".env" ]; then
    log "Creating .env file with memory management settings..."
    cat > .env << 'EOF'
# Ghost Mannequin Pipeline Environment Configuration

# Memory Management (based on 2024 research findings)
NODE_OPTIONS="--expose-gc --optimize-for-size --max-old-space-size=512"
GHOST_MEMORY_THRESHOLD=400
GHOST_AUTO_CLEANUP=true
GHOST_GC_INTERVAL=30000

# Canvas Memory Management
CANVAS_MEMORY_LIMIT=50
CANVAS_AUTO_CLEANUP=true

# SAM Processing Limits
SAM_MEMORY_LIMIT=200
SAM_AUTO_RESTART=true

# Static Mask Cache Configuration
STATIC_MASK_CACHE_ENABLED=true
STATIC_MASK_CACHE_SIZE=100
STATIC_MASK_CACHE_AGE_DAYS=30

# Development/Production Mode
NODE_ENV=development
PORT=3000
EOF
    success ".env file created with memory management settings ✅"
else
    log ".env file already exists (not modified)"
fi

# Step 8: Update package.json scripts for memory management
log "Step 8: Updating package.json scripts"

# Check if jq is available for JSON manipulation
if command_exists jq; then
    # Add memory-optimized scripts to package.json
    jq '.scripts.dev = "NODE_OPTIONS=\"--expose-gc --max-old-space-size=768\" next dev"' package.json > package.json.tmp && mv package.json.tmp package.json
    jq '.scripts.start = "NODE_OPTIONS=\"--expose-gc --max-old-space-size=512\" next start"' package.json > package.json.tmp && mv package.json.tmp package.json
    jq '.scripts.build = "NODE_OPTIONS=\"--expose-gc --max-old-space-size=1024\" next build"' package.json > package.json.tmp && mv package.json.tmp package.json
    
    # Add PM2 scripts
    jq '.scripts."pm2:start" = "pm2 start ecosystem.config.js --env production"' package.json > package.json.tmp && mv package.json.tmp package.json
    jq '.scripts."pm2:dev" = "pm2 start ecosystem.config.js --env development"' package.json > package.json.tmp && mv package.json.tmp package.json
    jq '.scripts."pm2:stop" = "pm2 stop ecosystem.config.js"' package.json > package.json.tmp && mv package.json.tmp package.json
    jq '.scripts."pm2:restart" = "pm2 restart ecosystem.config.js"' package.json > package.json.tmp && mv package.json.tmp package.json
    jq '.scripts."pm2:logs" = "pm2 logs"' package.json > package.json.tmp && mv package.json.tmp package.json
    
    success "package.json scripts updated with memory management ✅"
else
    warn "jq not available. Please manually add memory-optimized scripts to package.json:"
    echo '  "dev": "NODE_OPTIONS=\"--expose-gc --max-old-space-size=768\" next dev"'
    echo '  "start": "NODE_OPTIONS=\"--expose-gc --max-old-space-size=512\" next start"'
    echo '  "build": "NODE_OPTIONS=\"--expose-gc --max-old-space-size=1024\" next build"'
fi

# Step 9: Install PM2 for production process management
log "Step 9: Installing PM2 for production process management"

if ! command_exists pm2; then
    log "Installing PM2 globally..."
    npm install -g pm2
    success "PM2 installed ✅"
else
    log "PM2 already installed ✅"
fi

# Step 10: Final verification
log "Step 10: Final verification"

echo ""
echo "🎉 Installation Summary"
echo "======================"

# Node.js version
NODE_VERSION=$(node --version)
echo "• Node.js: $NODE_VERSION"

# npm version
NPM_VERSION=$(npm --version)
echo "• npm: $NPM_VERSION"

# Canvas check
if npm list canvas >/dev/null 2>&1; then
    CANVAS_VERSION=$(npm list canvas --depth=0 | grep canvas | cut -d'@' -f2)
    echo "• Canvas: $CANVAS_VERSION ✅"
else
    echo "• Canvas: Not installed ❌"
fi

# PM2 check
if command_exists pm2; then
    PM2_VERSION=$(pm2 --version)
    echo "• PM2: $PM2_VERSION ✅"
else
    echo "• PM2: Not installed ❌"
fi

# Directory structure
echo ""
echo "📁 Directory Structure:"
echo "• $(pwd)/cache/static-masks/ (permissions: $(stat -f %A cache/static-masks/ 2>/dev/null || stat -c %a cache/static-masks/ 2>/dev/null || echo 'unknown'))"
echo "• $(pwd)/logs/ (permissions: $(stat -f %A logs/ 2>/dev/null || stat -c %a logs/ 2>/dev/null || echo 'unknown'))"
echo "• $(pwd)/scripts/ (permissions: $(stat -f %A scripts/ 2>/dev/null || stat -c %a scripts/ 2>/dev/null || echo 'unknown'))"

echo ""
success "🚀 Canvas installation and setup completed!"

echo ""
echo "📋 Next Steps:"
echo "1. Run 'npm run dev' to start development server with memory optimization"
echo "2. Run 'npm run pm2:dev' to start with PM2 process management"
echo "3. Monitor memory usage in logs/ghost-pipeline.log"
echo "4. Canvas memory leaks should be prevented with explicit cleanup"
echo ""

echo "🔍 Troubleshooting:"
echo "• If canvas still fails: npm rebuild canvas --build-from-source"
echo "• If permission errors: ensure you're not using sudo/root"
echo "• If memory issues: check PM2 logs with 'pm2 logs'"
echo "• For static masks: they'll be cached in cache/static-masks/"
echo ""

log "Canvas installation fix script completed"