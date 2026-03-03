/**
 * INTERFACE DO USUÁRIO - PROMOCITY
 * Renderização dinâmica e manipulação de DOM
 * VERSÃO CORRIGIDA - Com botões WhatsApp, perfil clicável e Mapa
 */

const ui = {
    // Elementos cacheados
    elements: {},

    /**
     * Inicializa referências de elementos DOM
     */
    init() {
        // Telas
        this.elements.screens = {
            login: document.getElementById('login-screen'),
            register: document.getElementById('register-screen'),
            main: document.getElementById('main-screen'),
            profile: document.getElementById('profile-screen'),
            favorites: document.getElementById('favorites-screen'),
            publish: document.getElementById('publish-screen'),
            search: document.getElementById('search-screen'),
            story: document.getElementById('story-viewer'),
            editProfile: document.getElementById('edit-profile-screen'),
            'story-publish': document.getElementById('story-publish-screen'),
            // NOVA: Tela do mapa
            map: document.getElementById('map-screen')
        };

        // Containers
        this.elements.feed = document.getElementById('feed-list');
        this.elements.stories = document.getElementById('stories-list');
        this.elements.favorites = document.getElementById('favorites-list');
        this.elements.profile = document.getElementById('profile-content');
        this.elements.searchResults = document.getElementById('search-results');
        this.elements.toastContainer = document.getElementById('toast-container');
        this.elements.loading = document.getElementById('loading-overlay');
        this.elements.bottomNav = document.getElementById('bottom-nav');
        // NOVO: Container do mapa
        this.elements.mapList = document.getElementById('map-promo-list');
    },

    /**
     * Navegação entre telas
     */
    navigateTo(screenName) {
        Object.values(this.elements.screens).forEach(screen => {
            if (screen) screen.classList.add('hidden');
        });

        const target = this.elements.screens[screenName];
        if (target) {
            target.classList.remove('hidden');
            window.scrollTo(0, 0);
        }

        // Mostrar/esconder bottom nav
        if (screenName === 'main' || screenName === 'search' || screenName === 'favorites' || screenName === 'profile' || screenName === 'map') {
            this.elements.bottomNav.classList.remove('hidden');
            this.updateNavActive(screenName);
        } else {
            this.elements.bottomNav.classList.add('hidden');
        }
    },

    /**
     * Atualiza item ativo na navegação
     */
    updateNavActive(screenName) {
        const map = {
            'main': 'main-screen',
            'search': 'search-screen',
            'favorites': 'favorites-screen',
            'profile': 'profile-screen',
            'map': 'map-screen'
        };

        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
            if (item.dataset.screen === map[screenName]) {
                item.classList.add('active');
            }
        });
    },

    /**
     * Mostra/esconde loading
     */
    showLoading(show = true) {
        this.elements.loading.classList.toggle('hidden', !show);
    },

    /**
     * Toast notifications
     */
    showToast(message, type = 'info', duration = 3000) {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icons = {
            success: 'check-circle',
            error: 'exclamation-circle',
            warning: 'exclamation-triangle',
            info: 'info-circle'
        };

        toast.innerHTML = `
            <i class="fas fa-${icons[type]}"></i>
            <span class="toast-message">${message}</span>
            <button class="toast-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;

        this.elements.toastContainer.appendChild(toast);

        if (duration > 0) {
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transform = 'translateY(-20px)';
                setTimeout(() => toast.remove(), 300);
            }, duration);
        }
    },

    /**
     * Agrupa stories por autor
     */
    groupStoriesByAuthor(stories) {
        const grouped = {};
        stories.forEach(story => {
            const authorId = story.author.id;
            if (!grouped[authorId]) {
                grouped[authorId] = {
                    author: story.author,
                    stories: []
                };
            }
            grouped[authorId].stories.push(story);
        });
        return Object.values(grouped).map(group => {
            group.stories.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            return group;
        });
    },

    /**
     * Renderiza lista de stories (agrupados por autor)
     */
    renderStories(stories) {
        let html = '';

        // Botão de adicionar para todos os usuários logados
        if (auth.isAuthenticated()) {
            html += `
                <div class="story-item" id="add-story-btn">
                    <div class="story-avatar" style="background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%); display: flex; align-items: center; justify-content: center;">
                        <i class="fas fa-plus" style="color: white; font-size: 2rem;"></i>
                    </div>
                    <span>Adicionar</span>
                </div>
            `;
        }

        if (!stories || stories.length === 0) {
            if (!auth.isAuthenticated()) {
                html += `
                    <div class="story-item">
                        <div class="story-avatar" style="background: var(--bg-tertiary); display: flex; align-items: center; justify-content: center;">
                            <i class="fas fa-camera" style="color: var(--text-muted); font-size: 2rem;"></i>
                        </div>
                        <span>Sem stories</span>
                    </div>
                `;
            }
            this.elements.stories.innerHTML = html;
            this.attachStoryListeners();
            return;
        }

        const grouped = this.groupStoriesByAuthor(stories);

        grouped.forEach(group => {
            const latestStory = group.stories[0];
            const storyCount = group.stories.length;
            
            const avatarClass = storyCount > 1 ? 'story-avatar multiple' : 'story-avatar';
            
            const storyImageUrl = latestStory.image_url || '';
            
            html += `
                <div class="story-item" data-author-id="${group.author.id}" data-story-ids='${JSON.stringify(group.stories.map(s => s.id))}'>
                    <div class="${avatarClass}">
                        <img src="${storyImageUrl}" alt="${group.author.business_name || group.author.name}" loading="lazy" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'72\' height=\'72\' viewBox=\'0 0 72 72\'%3E%3Crect width=\'72\' height=\'72\' fill=\'%23333\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\' fill=\'%23aaa\' font-size=\'24\' font-family=\'Arial\'%3E📷%3C/text%3E%3C/svg%3E'">
                    </div>
                    <span>${group.author.business_name || group.author.name}</span>
                </div>
            `;
        });

        this.elements.stories.innerHTML = html;
        this.attachStoryListeners();
    },

    /**
     * Anexa listeners aos stories e ao botão de adicionar
     */
    attachStoryListeners() {
        document.querySelectorAll('.story-item[data-author-id]').forEach(item => {
            item.addEventListener('click', (e) => {
                const authorId = item.dataset.authorId;
                const storyIds = JSON.parse(item.dataset.storyIds || '[]');
                if (authorId && storyIds.length > 0) {
                    app.viewAuthorStories(authorId, storyIds);
                }
            });
        });

        const addBtn = document.getElementById('add-story-btn');
        if (addBtn) {
            addBtn.addEventListener('click', () => {
                if (!auth.isAuthenticated()) {
                    ui.showToast('Faça login para publicar stories', 'warning');
                    ui.navigateTo('login');
                    return;
                }
                ui.navigateTo('story-publish');
                const expiresInput = document.getElementById('story-expires');
                if (expiresInput) {
                    const now = new Date();
                    now.setHours(now.getHours() + 24);
                    const year = now.getFullYear();
                    const month = String(now.getMonth() + 1).padStart(2, '0');
                    const day = String(now.getDate()).padStart(2, '0');
                    const hours = String(now.getHours()).padStart(2, '0');
                    const minutes = String(now.getMinutes()).padStart(2, '0');
                    expiresInput.value = `${year}-${month}-${day}T${hours}:${minutes}`;
                }
            });
        }
    },

    /**
     * Renderiza sequência de stories de um autor
     */
    renderStorySequence(stories) {
        if (!stories || stories.length === 0) return;

        let currentIndex = 0;
        const viewer = this.elements.screens.story;
        const content = document.getElementById('story-content');
        const progress = document.getElementById('story-progress');
        const closeBtn = document.getElementById('close-story');
        
        if (closeBtn && closeBtn.parentNode) {
            const newCloseBtn = closeBtn.cloneNode(true);
            closeBtn.parentNode.replaceChild(newCloseBtn, closeBtn);
        }
        
        const showStory = (index) => {
            const story = stories[index];
            
            const authorAvatar = story.author?.avatar_url 
                ? story.author.avatar_url 
                : 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'40\' height=\'40\' viewBox=\'0 0 40 40\'%3E%3Crect width=\'40\' height=\'40\' fill=\'%23333\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\' fill=\'%23aaa\' font-size=\'16\' font-family=\'Arial\'%3E%3C/text%3E%3C/svg%3E';

            const rawPhone = story.whatsapp || story.author?.phone || '';
            let cleanNumber = rawPhone.replace(/\D/g, '');
            let whatsappNumber = '';
            
            if (cleanNumber.length === 10 || cleanNumber.length === 11) {
                whatsappNumber = '55' + cleanNumber;
            } else if (cleanNumber.length > 0) {
                whatsappNumber = cleanNumber;
            }
            
            const defaultMessage = 'Olá! Vi seu story no PROMOCITY e me interessei. Poderia me dar mais informações?';
            const encodedMessage = encodeURIComponent(defaultMessage);
            const whatsappLink = `https://wa.me/${whatsappNumber}?text=${encodedMessage}`;

            const captionHtml = story.caption ? `<p class="story-caption">${story.caption}</p>` : '';

            const isAuthor = auth.currentUser && auth.currentUser.id === story.author?.id;

            content.innerHTML = `
                <img src="${story.image_url}" alt="Story" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'400\' height=\'800\' viewBox=\'0 0 400 800\'%3E%3Crect width=\'400\' height=\'800\' fill=\'%23333\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\' fill=\'%23aaa\' font-size=\'24\' font-family=\'Arial\'%3EImagem não disponível%3C/text%3E%3C/svg%3E'">
                <div class="story-info">
                    <div class="story-author" onclick="app.loadProfileByAuthor('${story.author?.id}')" style="cursor: pointer;">
                        <img src="${authorAvatar}" alt="">
                        <span>${story.author?.business_name || story.author?.name || 'Usuário'}</span>
                    </div>
                    <p>${utils.formatRelativeTime(story.created_at)}</p>
                    ${captionHtml}
                    ${whatsappNumber ? `
                        <a href="${whatsappLink}" target="_blank" class="story-whatsapp-btn" onclick="event.stopPropagation()">
                            <i class="fab fa-whatsapp"></i> Contato
                        </a>
                    ` : ''}
                    ${isAuthor ? `
                        <button class="story-delete-btn" onclick="app.deleteStory('${story.id}')">
                            <i class="fas fa-trash"></i> Excluir story
                        </button>
                    ` : ''}
                </div>
            `;

            progress.style.transition = 'none';
            progress.style.width = '0%';
            progress.offsetHeight;
            setTimeout(() => {
                progress.style.transition = 'width 5s linear';
                progress.style.width = '100%';
            }, 100);
        };

        const oldNext = document.getElementById('next-story');
        if (oldNext) oldNext.remove();
        const oldPrev = document.getElementById('prev-story');
        if (oldPrev) oldPrev.remove();

        if (stories.length > 1) {
            const nextButton = document.createElement('button');
            nextButton.id = 'next-story';
            nextButton.className = 'story-nav next';
            nextButton.innerHTML = '<i class="fas fa-chevron-right"></i>';
            nextButton.addEventListener('click', (e) => {
                e.stopPropagation();
                if (currentIndex < stories.length - 1) {
                    currentIndex++;
                    showStory(currentIndex);
                } else {
                    this.closeStoryViewer();
                }
            });

            const prevButton = document.createElement('button');
            prevButton.id = 'prev-story';
            prevButton.className = 'story-nav prev';
            prevButton.innerHTML = '<i class="fas fa-chevron-left"></i>';
            prevButton.addEventListener('click', (e) => {
                e.stopPropagation();
                if (currentIndex > 0) {
                    currentIndex--;
                    showStory(currentIndex);
                }
            });

            viewer.appendChild(nextButton);
            viewer.appendChild(prevButton);
        }

        viewer.classList.remove('hidden');
        showStory(0);

        const totalTime = stories.length * 5000;
        const timeout = setTimeout(() => this.closeStoryViewer(), totalTime);

        const newCloseBtn = document.getElementById('close-story');
        if (newCloseBtn) {
            newCloseBtn.onclick = () => {
                clearTimeout(timeout);
                this.closeStoryViewer();
            };
        }
    },

    /**
     * Fecha o visualizador de stories
     */
    closeStoryViewer() {
        const viewer = this.elements.screens.story;
        viewer.classList.add('hidden');
        const next = document.getElementById('next-story');
        if (next) next.remove();
        const prev = document.getElementById('prev-story');
        if (prev) prev.remove();
    },

    /**
     * Renderiza feed de promoções
     */
    renderFeed(promotions, container = this.elements.feed) {
        if (!promotions || promotions.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-inbox"></i>
                    <p>Nenhuma promoção encontrada</p>
                </div>
            `;
            return;
        }

        const html = promotions.map(promo => this.createPromoCard(promo)).join('');
        container.innerHTML = html;
    },

    /**
     * Cria card de promoção - com botão WhatsApp e perfil clicável
     */
    createPromoCard(promo) {
        const isHot = promo.is_hot;
        const discount = promo.old_price ? 
            Math.round(((promo.old_price - promo.new_price) / promo.old_price) * 100) : 0;

        const avatarUrl = promo.author.avatar_url 
            ? promo.author.avatar_url 
            : 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'40\' height=\'40\' viewBox=\'0 0 40 40\'%3E%3Crect width=\'40\' height=\'40\' fill=\'%23333\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\' fill=\'%23aaa\' font-size=\'16\' font-family=\'Arial\'%3E%3C/text%3E%3C/svg%3E';

        const placeholderImage = 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'400\' height=\'300\' viewBox=\'0 0 400 300\'%3E%3Crect width=\'400\' height=\'300\' fill=\'%23cccccc\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\' fill=\'%23999\' font-size=\'24\' font-family=\'Arial\'%3EImagem não disponível%3C/text%3E%3C/svg%3E';

        const isAuthor = auth.currentUser && auth.currentUser.id === promo.author.id;

        // Botão WhatsApp para a promoção
        const rawPhone = promo.author?.phone || '';
        let cleanNumber = rawPhone.replace(/\D/g, '');
        let whatsappNumber = '';
        let whatsappLink = '';
        
        if (cleanNumber.length === 10 || cleanNumber.length === 11) {
            whatsappNumber = '55' + cleanNumber;
            const message = encodeURIComponent(`Olá! Vi sua promoção "${promo.title}" no PROMOCITY e me interessei. Ainda está disponível?`);
            whatsappLink = `https://wa.me/${whatsappNumber}?text=${message}`;
        }

        return `
            <article class="promo-card" data-id="${promo.id}">
                <div class="promo-header">
                    <div class="promo-author" onclick="app.loadProfileByAuthor('${promo.author.id}')" style="cursor: pointer;">
                        <img src="${avatarUrl}" 
                             alt="${promo.author.business_name || promo.author.name}" class="author-avatar"
                             onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'40\' height=\'40\' viewBox=\'0 0 40 40\'%3E%3Crect width=\'40\' height=\'40\' fill=\'%23333\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\' fill=\'%23aaa\' font-size=\'16\' font-family=\'Arial\'%3E%3C/text%3E%3C/svg%3E'">
                        <div class="author-info">
                            <h4>${promo.author.business_name || promo.author.name}</h4>
                            <span>${utils.formatRelativeTime(promo.created_at)}</span>
                        </div>
                    </div>
                    ${isHot ? '<span class="promo-badge hot">HOT 🔥</span>' : '<span class="promo-badge new">NOVO</span>'}
                </div>
                
                <img src="${promo.image_url || placeholderImage}" 
                     alt="${promo.title}" 
                     class="promo-image" 
                     loading="lazy"
                     onerror="this.src='${placeholderImage}'">
                
                <div class="promo-content">
                    <h3 class="promo-title">${promo.title}</h3>
                    <p class="promo-description">${promo.description}</p>
                    
                    <div class="promo-prices">
                        ${promo.old_price ? `<span class="old-price">${utils.formatCurrency(promo.old_price)}</span>` : ''}
                        <span class="new-price">${utils.formatCurrency(promo.new_price)}</span>
                        ${discount > 0 ? `<span class="discount-badge">-${discount}%</span>` : ''}
                    </div>
                    
                    <div class="promo-actions">
                        <div class="action-group">
                            <button class="action-btn ${promo.isLiked ? 'active' : ''}" onclick="app.likePromo('${promo.id}')">
                                <i class="${promo.isLiked ? 'fas' : 'far'} fa-heart"></i>
                                <span>${promo.likes_count || 0}</span>
                            </button>
                            <button class="action-btn" onclick="app.sharePromo('${promo.id}')">
                                <i class="fas fa-share-alt"></i>
                            </button>
                            ${whatsappLink ? `
                                <button class="action-btn" onclick="window.open('${whatsappLink}', '_blank')">
                                    <i class="fab fa-whatsapp"></i>
                                </button>
                            ` : ''}
                        </div>
                        <div style="display: flex; gap: var(--spacing-sm);">
                            ${isAuthor ? `
                                <button class="action-btn" onclick="app.editPromo('${promo.id}')" title="Editar">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="action-btn" onclick="app.confirmDeletePromo('${promo.id}')" title="Excluir">
                                    <i class="fas fa-trash-alt" style="color: var(--error);"></i>
                                </button>
                            ` : ''}
                            <button class="action-btn ${promo.isFavorited ? 'active' : ''}" onclick="app.toggleFavorite('${promo.id}')">
                                <i class="${promo.isFavorited ? 'fas' : 'far'} fa-bookmark"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </article>
        `;
    },

    /**
     * Renderiza perfil do usuário
     */
    renderProfile(user) {
        console.log('🔍 renderProfile chamado com user:', user);
        
        if (!user) {
            console.error('❌ Erro: user é null ou undefined');
            this.elements.profile.innerHTML = '<div class="error-state">Erro: dados de usuário não encontrados</div>';
            return;
        }

        if (!user.profile) {
            console.error('❌ Erro: user.profile não existe');
            this.elements.profile.innerHTML = '<div class="error-state">Erro: perfil não encontrado</div>';
            return;
        }

        try {
            const profile = user.profile;
            const isMerchant = profile.user_type === 'merchant';

            const stats = isMerchant ? [
                { label: 'Promoções', value: profile.promotions_count || 0 },
                { label: 'Seguidores', value: profile.followers_count || 0 },
                { label: 'Curtidas', value: profile.total_likes || 0 }
            ] : [
                { label: 'Favoritos', value: profile.favorites?.length || 0 },
                { label: 'Seguindo', value: profile.following_count || 0 }
            ];

            const avatarUrl = profile.avatar_url 
                ? profile.avatar_url 
                : 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'120\' height=\'120\' viewBox=\'0 0 120 120\'%3E%3Crect width=\'120\' height=\'120\' fill=\'%23333\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\' fill=\'%23aaa\' font-size=\'40\' font-family=\'Arial\'%3E%3C/text%3E%3C/svg%3E';

            const name = isMerchant ? (profile.business_name || profile.name) : profile.name;

            // Botão WhatsApp do perfil
            const rawPhone = profile.phone || '';
            let cleanNumber = rawPhone.replace(/\D/g, '');
            let whatsappNumber = '';
            let whatsappLink = '';
            
            if (cleanNumber.length === 10 || cleanNumber.length === 11) {
                whatsappNumber = '55' + cleanNumber;
                const message = encodeURIComponent('Olá! Vi seu perfil no PROMOCITY e gostaria de mais informações.');
                whatsappLink = `https://wa.me/${whatsappNumber}?text=${message}`;
            }

            // Link da loja virtual
            const storeLink = profile.business_store_link;

            const html = `
                <div class="profile-header">
                    <img src="${avatarUrl}" alt="${name}" class="profile-avatar"
                         onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'120\' height=\'120\' viewBox=\'0 0 120 120\'%3E%3Crect width=\'120\' height=\'120\' fill=\'%23333\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\' fill=\'%23aaa\' font-size=\'40\' font-family=\'Arial\'%3E%3C/text%3E%3C/svg%3E'">
                    <h2 class="profile-name">${name}</h2>
                    <span class="profile-type">
                        <i class="fas fa-${isMerchant ? 'store' : 'user'}"></i>
                        ${isMerchant ? 'Comerciante' : 'Consumidor'}
                    </span>
                    
                    <div class="profile-stats">
                        ${stats.map(stat => `
                            <div class="stat">
                                <span class="stat-value">${stat.value}</span>
                                <span class="stat-label">${stat.label}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <div class="profile-info">
                    <div class="info-item">
                        <i class="fas fa-user"></i>
                        <div class="info-content">
                            <span class="info-label">Nome</span>
                            <span class="info-value">${profile.name || ''}</span>
                        </div>
                    </div>
                    
                    <div class="info-item">
                        <i class="fas fa-envelope"></i>
                        <div class="info-content">
                            <span class="info-label">Email</span>
                            <span class="info-value">${profile.email || ''}</span>
                        </div>
                    </div>
                    
                    <div class="info-item">
                        <i class="fas fa-phone"></i>
                        <div class="info-content">
                            <span class="info-label">WhatsApp</span>
                            <span class="info-value">${profile.phone || ''}</span>
                        </div>
                    </div>

                    ${isMerchant ? `
                        <div class="info-item">
                            <i class="fas fa-map-marker-alt"></i>
                            <div class="info-content">
                                <span class="info-label">Endereço</span>
                                <span class="info-value">${profile.business_address || 'Não informado'}</span>
                            </div>
                        </div>
                        <div class="info-item">
                            <i class="fas fa-tag"></i>
                            <div class="info-content">
                                <span class="info-label">Categoria</span>
                                <span class="info-value">${profile.business_category || 'Não informada'}</span>
                            </div>
                        </div>
                        ${storeLink ? `
                            <div class="info-item">
                                <i class="fas fa-store"></i>
                                <div class="info-content">
                                    <span class="info-label">Loja Virtual</span>
                                    <a href="${storeLink}" target="_blank" class="info-value store-link">${storeLink}</a>
                                </div>
                            </div>
                        ` : ''}
                    ` : ''}
                </div>

                ${whatsappLink ? `
                    <a href="${whatsappLink}" target="_blank" class="btn btn-primary btn-block" style="margin-bottom: 10px; background: #25D366; border-color: #25D366;">
                        <i class="fab fa-whatsapp"></i> Conversar no WhatsApp
                    </a>
                ` : ''}

                ${isMerchant ? `
                    <button class="btn btn-primary btn-block" onclick="app.navigateToPublish()" style="margin-bottom: 10px;">
                        <i class="fas fa-plus-circle"></i> Publicar Promoção
                    </button>
                ` : ''}

                <button class="btn btn-primary btn-block logout-btn" onclick="app.logout()">
                    <i class="fas fa-sign-out-alt"></i> Sair da conta
                </button>
            `;

            this.elements.profile.innerHTML = html;

        } catch (error) {
            console.error('❌ Erro em renderProfile:', error);
            this.elements.profile.innerHTML = `<div class="error-state">Erro ao renderizar perfil: ${error.message}</div>`;
        }
    },

    /**
     * Renderiza a tela de edição de perfil
     */
    renderEditProfile(user) {
        if (!user || !user.profile) return;

        const profile = user.profile;
        const isMerchant = profile.user_type === 'merchant';

        const avatarPreview = document.getElementById('edit-avatar-preview');
        if (avatarPreview) {
            avatarPreview.src = profile.avatar_url || 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'120\' height=\'120\' viewBox=\'0 0 120 120\'%3E%3Crect width=\'120\' height=\'120\' fill=\'%23333\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\' fill=\'%23aaa\' font-size=\'40\' font-family=\'Arial\'%3E%3C/text%3E%3C/svg%3E';
        }

        document.getElementById('edit-name').value = profile.name || '';
        document.getElementById('edit-email').value = profile.email || '';
        document.getElementById('edit-phone').value = profile.phone || '';

        const merchantFields = document.getElementById('edit-merchant-fields');
        if (isMerchant) {
            merchantFields.classList.remove('hidden');
            
            // Campos existentes
            document.getElementById('edit-business-name').value = profile.business_name || '';
            document.getElementById('edit-business-address').value = profile.business_address || '';
            document.getElementById('edit-business-category').value = profile.business_category || '';
            document.getElementById('edit-business-store-link').value = profile.business_store_link || '';
            
            // NOVOS: Campos de coordenadas (se existirem no HTML)
            const latField = document.getElementById('edit-business-latitude');
            const lngField = document.getElementById('edit-business-longitude');
            
            if (latField) latField.value = profile.latitude || '';
            if (lngField) lngField.value = profile.longitude || '';
            
        } else {
            merchantFields.classList.add('hidden');
        }
    },

    /**
     * Renderiza visualizador de story
     */
    renderStoryViewer(story) {
        this.renderStorySequence([story]);
    },

    /**
     * Atualiza contador de curtidas na UI
     */
    updateLikeCount(promoId, count, isLiked) {
        const card = document.querySelector(`[data-id="${promoId}"]`);
        if (!card) return;

        const btn = card.querySelector('.action-group .action-btn:first-child');
        if (!btn) return;
        const icon = btn.querySelector('i');
        const span = btn.querySelector('span');

        btn.classList.toggle('active', isLiked);
        icon.className = isLiked ? 'fas fa-heart' : 'far fa-heart';
        span.textContent = count;
    },

    /**
     * Atualiza estado de favorito na UI
     */
    updateFavoriteState(promoId, isFavorited) {
        const card = document.querySelector(`[data-id="${promoId}"]`);
        if (!card) return;

        const btn = card.querySelectorAll('.action-group + div .action-btn');
        if (!btn) return;
        const icon = btn.querySelector('i');

        btn.classList.toggle('active', isFavorited);
        icon.className = isFavorited ? 'fas fa-bookmark' : 'far fa-bookmark';
    },

    // ==================== NOVAS FUNÇÕES PARA O MAPA ====================

    /**
     * Renderiza a lista de promoções no mapa
     */
    renderMapPromoList(promotions) {
        const container = this.elements.mapList;
        if (!container) return;

        if (!promotions || promotions.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-map-marked-alt"></i>
                    <p>Nenhuma promoção com localização encontrada</p>
                </div>
            `;
            return;
        }

        let html = '<h3>Promoções próximas</h3>';
        
        promotions.forEach(promo => {
            const imageUrl = promo.image_url || '';
            const storeName = promo.author?.business_name || promo.author?.name || 'Comerciante';
            const price = utils.formatCurrency(promo.new_price);
            
            html += `
                <div class="map-promo-item" data-promo-id="${promo.id}" onclick="app.openPromoFromMap('${promo.id}')">
                    <img src="${imageUrl}" 
                         alt="${promo.title}" 
                         class="map-promo-image" 
                         onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'70\' height=\'70\' viewBox=\'0 0 70 70\'%3E%3Crect width=\'70\' height=\'70\' fill=\'%23cccccc\'/%3E%3Ctext x=\'35\' y=\'35\' text-anchor=\'middle\' dy=\'.3em\' fill=\'%23999\' font-size=\'12\' font-family=\'Arial\'%3E📷%3C/text%3E%3C/svg%3E'">
                    <div class="map-promo-info">
                        <h4>${promo.title}</h4>
                        <div class="map-promo-store">${storeName}</div>
                        <div class="map-promo-price">${price}</div>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    }
};

// Exportação global
window.ui = ui;