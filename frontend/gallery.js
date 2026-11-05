/**
 * Gallery Page - Premium Editorial Design System
 * Handles dynamic image rendering, lazy-loading, and premium interactions
 */

// Design metadata for visual hierarchy and editorial context
const DESIGNS = [
  { id: 1, file: '1.jpg', name: 'Midnight Bloom', style: 'Abstract', creator: 'Community' },
  { id: 2, file: '2.png', name: 'Urban Pulse', style: 'Geometric', creator: 'Featured' },
  { id: 3, file: '3.png', name: 'Neon Drift', style: 'Digital', creator: 'Community' },
  { id: 4, file: '4.png', name: 'Electric Hour', style: 'Minimalist', creator: 'Featured' },
  { id: 5, file: '5.png', name: 'Silent Storm', style: 'Expressive', creator: 'Community' },
  { id: 6, file: '6.png', name: 'Cosmic Echo', style: 'Surreal', creator: 'Featured' },
  { id: 7, file: '7.png', name: 'Digital Wave', style: 'Tech', creator: 'Community' },
  { id: 8, file: '8.png', name: 'Retro Fire', style: 'Vintage', creator: 'Featured' },
  { id: 9, file: '9.jpg', name: 'Shadow Play', style: 'Dark', creator: 'Community' },
  { id: 10, file: '10.png', name: 'Crystal Mind', style: 'Abstract', creator: 'Featured' },
  { id: 11, file: '11.jpg', name: 'Neon Nights', style: 'Digital', creator: 'Community' },
  { id: 12, file: '12.jpg', name: 'Autumn Glow', style: 'Nature', creator: 'Featured' },
  { id: 13, file: '13.jpg', name: 'Void Echo', style: 'Minimalist', creator: 'Community' },
  { id: 14, file: '14.jpg', name: 'Prism Light', style: 'Geometric', creator: 'Featured' },
  { id: 15, file: '15.jpg', name: 'Neural Path', style: 'Tech', creator: 'Community' },
  { id: 16, file: '16.jpg', name: 'Lunar Dance', style: 'Surreal', creator: 'Featured' },
  { id: 17, file: '17.png', name: 'Electric Soul', style: 'Expressive', creator: 'Community' },
  { id: 18, file: '18.jpg', name: 'Frost Bloom', style: 'Nature', creator: 'Featured' },
  { id: 19, file: '19.jpg', name: 'Chaos Theory', style: 'Abstract', creator: 'Community' },
  { id: 20, file: '20.png', name: 'Aurora Rise', style: 'Digital', creator: 'Featured' },
  { id: 21, file: '21.jpg', name: 'Sonic Waves', style: 'Geometric', creator: 'Community' },
  { id: 22, file: '22.jpg', name: 'Velvet Night', style: 'Dark', creator: 'Featured' },
  { id: 23, file: '23.png', name: 'Solar Flare', style: 'Vibrant', creator: 'Community' },
  { id: 24, file: '24.png', name: 'Twin Horizons', style: 'Minimalist', creator: 'Featured' },
  { id: 25, file: '25.png', name: 'Quantum Leap', style: 'Tech', creator: 'Community' },
  { id: 26, file: '26.png', name: 'Ethereal Touch', style: 'Surreal', creator: 'Featured' },
  { id: 27, file: '27.png', name: 'Infinite Loop', style: 'Digital', creator: 'Community' }
];

// Global modal reference
let modalElement = null;

document.addEventListener('DOMContentLoaded', () => {
  console.log('[Gallery] Page loaded - starting initialization');
  initializeModal();
  renderGalleryGrid();
  setupInteractions();
  console.log('[Gallery] Initialization complete');
});

/**
 * Initialize reusable modal on page load
 */
function initializeModal() {
  console.log('[Modal Init] Creating modal element');
  
  const modal = document.createElement('div');
  modal.id = 'design-preview-modal';
  modal.className = 'design-modal';
  modal.innerHTML = `
    <div class="design-modal-backdrop"></div>
    <div class="design-modal-content">
      <button type="button" class="design-modal-close" aria-label="Close preview">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
      <div class="design-modal-image-wrapper">
        <img src="" alt="Design preview" class="design-modal-image">
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  modalElement = modal;
  console.log('[Modal Init] Modal element created and appended to body');
  
  const closeButton = modal.querySelector('.design-modal-close');
  const backdrop = modal.querySelector('.design-modal-backdrop');
  
  if (closeButton && backdrop) {
    closeButton.addEventListener('click', closeModal);
    backdrop.addEventListener('click', closeModal);
    console.log('[Modal Init] Close handlers attached');
  }
  
  // ESC key handler
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalElement && modalElement.classList.contains('active')) {
      console.log('[Modal] ESC key pressed - closing modal');
      closeModal();
    }
  });
  
  console.log('[Modal Init] Complete - modal ready');
}

/**
 * Dynamically render gallery grid with all 27 designs
 */
function renderGalleryGrid() {
  const galleryGrid = document.getElementById('gallery-grid');
  if (!galleryGrid) return;

  galleryGrid.innerHTML = DESIGNS.map((design) => `
    <article class="gallery-card" data-design="${design.id}" data-loaded="false">
      <div class="gallery-card-wrapper">
        <img 
          src="GRT-shirt/${design.file}" 
          alt="${design.name}"
          loading="lazy"
          class="gallery-image"
          data-design-id="${design.id}"
          onerror="console.warn('Failed to load image: GRT-shirt/${design.file}'); this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjIwIiBoZWlnaHQ9IjMwMCIgdmlld0JveD0iMCAwIDIyMCAzMDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzMzMyIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxyZWN0IHg9IjEwIiB5PSIxMCIgd2lkdGg9IjIwMCIgaGVpZ2h0PSIyODAiIHJ4PSIxMiIgcnk9IjEyIj48L3JlY3Q+PGNpcmNsZSBjeD0iMTEwIiBjeT0iMTUwIiByPSI0MCI+PC9jaXJjbGU+PC9zdmc+';"
        />
        <div class="gallery-overlay">
          <div class="gallery-overlay-content">
            <h3>${design.name}</h3>
            <button type="button" class="gallery-cta" data-design-id="${design.id}" data-image-src="GRT-shirt/${design.file}">View Design</button>
          </div>
        </div>
      </div>
      <div class="gallery-card-metadata" style="display: none;">
        <data class="style">${design.style}</data>
        <data class="creator">${design.creator}</data>
      </div>
    </article>
  `).join('');

  setupLazyLoad();
}

/**
 * Lazy-load images - browser native with loading="lazy" attribute
 */
function setupLazyLoad() {
  if ('IntersectionObserver' in window) {
    const imageObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          img.addEventListener('load', () => {
            img.closest('.gallery-card').dataset.loaded = 'true';
          });
          imageObserver.unobserve(img);
        }
      });
    });

    document.querySelectorAll('.gallery-image').forEach(img => {
      imageObserver.observe(img);
    });
  }
}

/**
 * Setup interactions for featured cards and gallery cards
 */
function setupInteractions() {
  console.log('[Interactions] Setting up event handlers');
  
  const featuredCards = document.querySelectorAll('.featured-card');
  const galleryGrid = document.getElementById('gallery-grid');

  console.log(`[Interactions] Found ${featuredCards.length} featured cards`);
  console.log(`[Interactions] Found gallery-grid:`, !!galleryGrid);

  // Featured card handlers
  featuredCards.forEach((card, index) => {
    card.addEventListener('click', (event) => {
      if (!event.target.closest('.featured-cta')) {
        const designId = card.dataset.design || 'new';
        console.log(`[Featured] Card ${index + 1} clicked - routing to design editor`);
        routeToDesignEditor(designId);
      }
    });

    const ctaButton = card.querySelector('.featured-cta');
    if (ctaButton) {
      ctaButton.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const designId = event.target.closest('.featured-card')?.dataset.design || 'new';
        console.log(`[Featured] CTA button clicked - routing to design editor (ID: ${designId})`);
        routeToDesignEditor(designId);
      });
    }
  });

  // Gallery CTA - Event Delegation
  if (galleryGrid) {
    console.log('[Gallery] Attaching event delegation to gallery-grid');
    
    galleryGrid.addEventListener('click', (event) => {
      const ctaButton = event.target.closest('.gallery-cta');
      
      if (ctaButton) {
        event.preventDefault();
        event.stopPropagation();
        
        const imageSrc = ctaButton.dataset.imageSrc;
        const designId = ctaButton.dataset.designId;
        
        console.log(`[Gallery] View Design clicked - ID: ${designId}, Image: ${imageSrc}`);
        
        if (!imageSrc) {
          console.error('[Gallery] ERROR: No image source found on button');
          console.log('[Gallery] Button element:', ctaButton);
          console.log('[Gallery] Button data attributes:', ctaButton.dataset);
          return;
        }
        
        openModal(imageSrc);
      }
    });
    
    console.log('[Gallery] Event delegation attached');
  } else {
    console.error('[Gallery] ERROR: gallery-grid not found in DOM');
  }

  setupFeaturedScroll();
  console.log('[Interactions] Setup complete');
}

/**
 * Open modal with design image
 */
function openModal(imageSrc) {
  console.log('[Modal] openModal() called with:', imageSrc);
  
  if (!modalElement) {
    console.error('[Modal] ERROR: Modal element not initialized');
    return;
  }
  
  const modalImage = modalElement.querySelector('.design-modal-image');
  if (!modalImage) {
    console.error('[Modal] ERROR: Modal image element not found');
    return;
  }
  
  console.log('[Modal] Setting image src and opening modal');
  
  // Update image
  modalImage.src = imageSrc;
  
  // Apply active state
  modalElement.classList.add('active');
  modalElement.style.display = 'flex';
  modalElement.style.opacity = '1';
  modalElement.style.visibility = 'visible';
  
  // Prevent background scroll
  document.body.style.overflow = 'hidden';
  
  console.log('[Modal] Modal displayed successfully - active class:', modalElement.classList.contains('active'));
}

/**
 * Close modal
 */
function closeModal() {
  console.log('[Modal] closeModal() called');
  
  if (!modalElement) return;
  
  // Remove active state
  modalElement.classList.remove('active');
  modalElement.style.display = 'none';
  modalElement.style.opacity = '0';
  modalElement.style.visibility = 'hidden';
  
  // Restore background scroll
  document.body.style.overflow = '';
  
  console.log('[Modal] Modal closed');
}

/**
 * Route to design editor
 */
function routeToDesignEditor(designId) {
  if (designId !== 'new') {
    sessionStorage.setItem('selectedDesignId', designId);
  }
  window.location.href = 'design.html';
}

/**
 * Setup featured section keyboard navigation
 */
function setupFeaturedScroll() {
  const scrollContainer = document.querySelector('.featured-scroll-container');
  if (!scrollContainer) return;

  scrollContainer.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      scrollContainer.scrollBy({ left: -300, behavior: 'smooth' });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      scrollContainer.scrollBy({ left: 300, behavior: 'smooth' });
    }
  });

  scrollContainer.style.scrollBehavior = 'smooth';
}
