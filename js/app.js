/**
 * APLICAÇÃO PRINCIPAL - PROMOCITY
 * Inicialização e controle de fluxo da aplicação
 * VERSÃO CORRIGIDA - Adicionadas funções do mapa
 */

const app = {
    // Estado global
    state: {
        isLoading: false,
        currentScreen: 'login',
        stories: [],
        promotions: [],
        favorites: []
    },

    /**
     * Inicialização da aplicação
     */
    async init() {
        console.log('🚀 Iniciando PROMOCITY...');
        
        // Inicializa UI
        ui.init();
        
        // Mostra loading
        ui.showLoading(true);
        
        try {
            // Verifica conexão com Supabase
            const isConnected = await window.checkSupabaseConnection();
            if (!isConnected) {
                throw new Error('Não foi possível conectar ao Supabase. Verifique sua conexão.');
            }

            // Inicializa autenticação
            const hasSession = await auth.init();
            
            if (hasSession) {
                console.log('✅ Usuário autenticado:', auth.currentUser?.email);
                await this.loadInitialData();
                ui.navigateTo('main');
            } else {
                console.log('ℹ️ Nenhuma sessão ativa');
                ui.navigateTo('login');
            }

            // Configura listeners
            this.setupEventListeners();
            this.setupAuthListener();
            
        } catch (error) {
            console.error('❌ Erro na inicialização:', error);
            ui.showToast('Erro ao iniciar: ' + error.message, 'error', 5000);
            ui.navigateTo('login');
        } finally {
            ui.showLoading(false);
        }
    },

    /**
     * Carrega dados iniciais (feed e stories)
     */
    async loadInitialData() {
        try {
            const [stories, promotions] = await Promise.all([
                db.getActiveStories(),
                db.getPromotions({ limit: 20 })
            ]);

            this.state.stories = stories;
            this.state.promotions = promotions;

            ui.renderStories(stories);
            ui.renderFeed(promotions);
            
        } catch (error) {
            console.error('Erro ao carregar dados:', error);
            ui.showToast('Erro ao carregar feed', 'error');
        }
    },

    /**
     * Configura listeners de eventos
     */
    setupEventListeners() {
        console.log('🔧 Configurando listeners...');

        // Navegação do bottom nav (excluindo o botão central)
        document.querySelectorAll('.nav-item:not(.nav-item-center)').forEach(item => {
            item.addEventListener('click', (e) => {
                const screen = e.currentTarget.dataset.screen;
                if (screen) {
                    const targetScreen = screen.replace('-screen', '');
                    ui.navigateTo(targetScreen);
                    
                    if (targetScreen === 'profile') {
                        this.loadProfile();
                    } else if (targetScreen === 'favorites') {
                        this.loadFavorites();
                    }
                }
            });
        });

        // ==================== BOTÃO CENTRAL (MENU FLUTUANTE) ====================
        const addMenuBtn = document.getElementById('btn-add-menu');
        const addMenu = document.getElementById('add-menu');
        const addStoryBtn = document.getElementById('add-story-btn');
        const addPromoBtn = document.getElementById('add-promo-btn');

        console.log('🔍 Botão central:', addMenuBtn ? 'encontrado' : 'NÃO encontrado');
        console.log('🔍 Menu flutuante:', addMenu ? 'encontrado' : 'NÃO encontrado');

        if (addMenuBtn && addMenu) {
            console.log('✅ Anexando listener ao botão central');
            
            // Remove qualquer listener anterior (para garantir)
            const newAddMenuBtn = addMenuBtn.cloneNode(true);
            addMenuBtn.parentNode.replaceChild(newAddMenuBtn, addMenuBtn);
            
            // Adiciona listener NOVO
            newAddMenuBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                console.log('🎯 Botão central clicado!');
                addMenu.classList.toggle('hidden');
            });

            // Fechar menu ao clicar fora
            document.addEventListener('click', (e) => {
                if (addMenu && !addMenu.classList.contains('hidden')) {
                    if (!addMenu.contains(e.target) && e.target.id !== 'btn-add-menu') {
                        console.log('👆 Fechando menu (clique fora)');
                        addMenu.classList.add('hidden');
                    }
                }
            });

            // Impedir que clique no menu feche ele
            addMenu.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }

        // Botão de novo story no menu
        if (addStoryBtn) {
            const newAddStoryBtn = addStoryBtn.cloneNode(true);
            addStoryBtn.parentNode.replaceChild(newAddStoryBtn, addStoryBtn);
            
            newAddStoryBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                console.log('📸 Botão story clicado');
                
                if (addMenu) addMenu.classList.add('hidden');
                
                if (!auth.isAuthenticated()) {
                    ui.showToast('Faça login primeiro', 'warning');
                    ui.navigateTo('login');
                    return false;
                }
                
                ui.navigateTo('story-publish');
                return false;
            });
        }

        // Botão de nova promoção no menu
        if (addPromoBtn) {
            const newAddPromoBtn = addPromoBtn.cloneNode(true);
            addPromoBtn.parentNode.replaceChild(newAddPromoBtn, addPromoBtn);
            
            newAddPromoBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                console.log('🏷️ Botão promoção clicado');
                
                if (addMenu) addMenu.classList.add('hidden');
                
                if (!auth.isAuthenticated()) {
                    ui.showToast('Faça login primeiro', 'warning');
                    ui.navigateTo('login');
                    return false;
                }
                
                if (!auth.isMerchant()) {
                    ui.showToast('Apenas comerciantes podem publicar promoções', 'warning');
                    return false;
                }
                
                ui.navigateTo('publish');
                return false;
            });
        }

        // Botões de voltar
        document.querySelectorAll('.back-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                ui.navigateTo('main');
            });
        });

        // Toggle tipo de usuário no cadastro
        document.querySelectorAll('.type-option').forEach(option => {
            option.addEventListener('click', (e) => {
                document.querySelectorAll('.type-option').forEach(o => o.classList.remove('active'));
                e.currentTarget.classList.add('active');
                
                const type = e.currentTarget.dataset.type;
                const merchantFields = document.getElementById('merchant-fields');
                if (merchantFields) merchantFields.classList.toggle('hidden', type !== 'merchant');
            });
        });

        // Login
        document.getElementById('login-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleLogin();
        });

        // Cadastro
        document.getElementById('register-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleRegister();
        });

        // Toggle telas auth
        document.getElementById('show-register')?.addEventListener('click', (e) => {
            e.preventDefault();
            ui.navigateTo('register');
        });

        document.getElementById('show-login')?.addEventListener('click', (e) => {
            e.preventDefault();
            ui.navigateTo('login');
        });

        // Upload de imagem preview (promoções)
        const imageUpload = document.getElementById('image-upload-area');
        const fileInput = document.getElementById('promo-image');
        const preview = document.getElementById('image-preview');

        if (imageUpload && fileInput) {
            imageUpload.addEventListener('click', () => fileInput.click());
        }
        
        if (fileInput && preview) {
            fileInput.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                        preview.src = event.target.result;
                        preview.classList.remove('hidden');
                    };
                    reader.readAsDataURL(file);
                }
            });
        }

        // Publicar promoção
        const publishForm = document.getElementById('publish-form');
        if (publishForm) {
            console.log('✅ Listener anexado ao #publish-form');
            publishForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('📢 Formulário de promoção submetido');
                await this.handlePublish();
            });
        } else {
            console.error('❌ Elemento #publish-form não encontrado');
        }

        // Busca
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            searchInput.addEventListener('input', utils.debounce(async (e) => {
                const term = e.target.value;
                if (term.length > 2) {
                    const results = await db.getPromotions({ search: term, limit: 20 });
                    ui.renderFeed(results, ui.elements.searchResults);
                } else if (term.length === 0) {
                    ui.elements.searchResults.innerHTML = '';
                }
            }, 500));
        }

        // Categorias
        document.querySelectorAll('.category-card').forEach(card => {
            card.addEventListener('click', async () => {
                const category = card.dataset.category;
                const results = await db.getPromotions({ category, limit: 20 });
                ui.renderFeed(results, ui.elements.searchResults);
            });
        });

        // Fechar story
        document.getElementById('close-story')?.addEventListener('click', () => {
            ui.closeStoryViewer();
        });

        // ==================== EDIÇÃO DE PERFIL ====================
        const editProfileBtn = document.getElementById('btn-edit-profile');
        if (editProfileBtn) {
            editProfileBtn.addEventListener('click', () => {
                this.editProfile();
            });
        }

        const saveProfileBtn = document.getElementById('btn-save-profile');
        if (saveProfileBtn) {
            saveProfileBtn.addEventListener('click', async (e) => {
                e.preventDefault();

                const updatedData = {
                    name: document.getElementById('edit-name')?.value || '',
                    phone: document.getElementById('edit-phone')?.value || '',
                };

                if (auth.currentUser?.profile?.user_type === 'merchant') {
                    updatedData.business_name = document.getElementById('edit-business-name')?.value || '';
                    updatedData.business_address = document.getElementById('edit-business-address')?.value || '';
                    updatedData.business_category = document.getElementById('edit-business-category')?.value || '';
                    updatedData.business_store_link = document.getElementById('edit-business-store-link')?.value || '';
                }

                await this.saveProfile(updatedData);
            });
        }

        const editAvatarInput = document.getElementById('edit-avatar-input');
        const editAvatarArea = document.getElementById('edit-avatar-area');
        if (editAvatarArea && editAvatarInput) {
            editAvatarArea.addEventListener('click', () => {
                editAvatarInput.click();
            });
        }
        if (editAvatarInput) {
            editAvatarInput.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (!file) return;

                ui.showLoading(true);
                try {
                    const result = await auth.updateAvatar(file);
                    if (result.success) {
                        ui.showToast('Foto atualizada!', 'success');
                        document.getElementById('edit-avatar-preview').src = result.url;
                    } else {
                        ui.showToast(result.error, 'error');
                    }
                } catch (error) {
                    ui.showToast('Erro ao atualizar foto: ' + error.message, 'error');
                } finally {
                    ui.showLoading(false);
                }
            });
        }

        // ==================== PUBLICAÇÃO DE STORIES ====================
        const storyImageUpload = document.getElementById('story-image-upload-area');
        const storyFileInput = document.getElementById('story-image');
        const storyPreview = document.getElementById('story-image-preview');

        if (storyImageUpload && storyFileInput) {
            storyImageUpload.addEventListener('click', () => storyFileInput.click());
        }

        if (storyFileInput && storyPreview) {
            storyFileInput.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                        storyPreview.src = event.target.result;
                        storyPreview.classList.remove('hidden');
                    };
                    reader.readAsDataURL(file);
                }
            });
        }

        const storyPublishForm = document.getElementById('story-publish-form');
        if (storyPublishForm) {
            console.log('✅ Listener anexado ao #story-publish-form');
            storyPublishForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('📸 Formulário de story submetido');
                await this.handlePublishStory();
            });
        } else {
            console.error('❌ Elemento #story-publish-form não encontrado');
        }
    },

    /**
     * Listener de mudanças de autenticação
     */
    setupAuthListener() {
        auth.onAuthStateChange((event, user) => {
            if (event === 'SIGNED_IN') {
                this.loadInitialData();
                ui.navigateTo('main');
                ui.showToast('Bem-vindo de volta!', 'success');
            } else if (event === 'SIGNED_OUT') {
                ui.navigateTo('login');
                ui.showToast('Você saiu da conta', 'info');
            }
        });
    },

    /**
     * Handler de login
     */
    async handleLogin() {
        const email = document.getElementById('login-email')?.value || '';
        const password = document.getElementById('login-password')?.value || '';

        ui.showLoading(true);
        const result = await auth.login(email, password);
        ui.showLoading(false);

        if (result.success) {
            ui.showToast('Login realizado com sucesso!', 'success');
        } else {
            ui.showToast(result.error, 'error');
        }
    },

    /**
     * Handler de cadastro
     */
    async handleRegister() {
        const userType = document.querySelector('input[name="user-type"]:checked')?.value || 'consumer';
        
        const userData = {
            name: document.getElementById('register-name')?.value || '',
            email: document.getElementById('register-email')?.value || '',
            password: document.getElementById('register-password')?.value || '',
            phone: document.getElementById('register-phone')?.value || '',
            userType: userType
        };

        if (userType === 'merchant') {
            userData.businessName = document.getElementById('business-name')?.value || '';
            userData.businessAddress = document.getElementById('business-address')?.value || '';
            userData.businessCategory = document.getElementById('business-category')?.value || '';
            userData.businessStoreLink = document.getElementById('business-store-link')?.value || '';
        }

        ui.showLoading(true);
        const result = await auth.register(userData);
        ui.showLoading(false);

        if (result.success) {
            ui.showToast('Conta criada! Verifique seu email.', 'success');
            ui.navigateTo('login');
        } else {
            ui.showToast(result.error, 'error');
        }
    },

    /**
     * Handler de publicação de stories
     */
    async handlePublishStory() {
        console.log('📸 handlePublishStory iniciado');
        
        const fileInput = document.getElementById('story-image');
        const whatsappInput = document.getElementById('story-whatsapp');
        const captionInput = document.getElementById('story-caption');
        const expiresInput = document.getElementById('story-expires');
        
        if (!fileInput || !whatsappInput || !captionInput || !expiresInput) {
            console.error('❌ Elementos do formulário de story não encontrados');
            ui.showToast('Erro interno: formulário não carregado', 'error');
            return;
        }

        const file = fileInput.files[0];
        if (!file) {
            ui.showToast('Selecione uma imagem para o story', 'warning');
            return;
        }

        const whatsapp = whatsappInput.value.trim();
        const caption = captionInput.value.trim();
        const expiresAt = expiresInput.value;

        if (!expiresAt) {
            ui.showToast('Defina a validade do story', 'warning');
            return;
        }

        ui.showLoading(true);

        try {
            const compressed = await utils.compressImage(file, 1200, 0.8);
            const imageUrl = await db.uploadImage(compressed, 'stories', auth.currentUser.id);
            await db.createStory(imageUrl, whatsapp || null, caption || null, new Date(expiresAt).toISOString());

            ui.showToast('Story publicado com sucesso!', 'success');

            document.getElementById('story-publish-form')?.reset();
            const storyPreview = document.getElementById('story-image-preview');
            if (storyPreview) storyPreview.classList.add('hidden');

            const stories = await db.getActiveStories();
            this.state.stories = stories;
            ui.renderStories(stories);

            ui.navigateTo('main');

        } catch (error) {
            console.error('❌ Erro ao publicar story:', error);
            ui.showToast('Erro ao publicar story: ' + error.message, 'error');
        } finally {
            ui.showLoading(false);
        }
    },

    /**
     * Navega para a tela de publicação
     */
    navigateToPublish() {
        ui.navigateTo('publish');
        const publishForm = document.getElementById('publish-form');
        if (publishForm) {
            publishForm.dataset.mode = '';
            publishForm.dataset.promoId = '';
            const submitBtn = publishForm.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Publicar Promoção';
            }
            const preview = document.getElementById('image-preview');
            if (preview) preview.classList.add('hidden');
            publishForm.reset();
        }
    },

    /**
     * Abre tela de edição de promoção
     */
    async editPromo(promoId) {
        console.log('✏️ editPromo chamado com ID:', promoId);
        
        let promo = this.state.promotions.find(p => p.id === promoId);
        
        if (!promo) {
            console.log('🔄 Buscando promoção no banco de dados...');
            try {
                const { data, error } = await supabaseClient
                    .from('promotions')
                    .select('*')
                    .eq('id', promoId)
                    .maybeSingle();
                
                if (error) throw error;
                if (!data) {
                    ui.showToast('Promoção não encontrada', 'error');
                    return;
                }
                promo = data;
            } catch (error) {
                console.error('❌ Erro ao buscar promoção:', error);
                ui.showToast('Erro ao carregar dados da promoção', 'error');
                return;
            }
        }

        try {
            document.getElementById('promo-title').value = promo.title || '';
            document.getElementById('promo-description').value = promo.description || '';
            document.getElementById('promo-old-price').value = promo.old_price || '';
            document.getElementById('promo-new-price').value = promo.new_price || '';
            document.getElementById('promo-hot').checked = promo.is_hot || false;
            document.getElementById('promo-category').value = promo.category || '';

            if (promo.expires_at) {
                const expiresDate = new Date(promo.expires_at).toISOString().slice(0, 16);
                document.getElementById('promo-expires').value = expiresDate;
            }

            const preview = document.getElementById('image-preview');
            if (promo.image_url) {
                preview.src = promo.image_url;
                preview.classList.remove('hidden');
            } else {
                preview.classList.add('hidden');
            }

            const publishForm = document.getElementById('publish-form');
            publishForm.dataset.mode = 'edit';
            publishForm.dataset.promoId = promoId;

            const submitBtn = publishForm.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.innerHTML = '<i class="fas fa-save"></i> Atualizar Promoção';
            }

            console.log('✅ Formulário preenchido');
            ui.navigateTo('publish');
            
        } catch (error) {
            console.error('❌ Erro ao preencher formulário:', error);
            ui.showToast('Erro ao preparar edição', 'error');
        }
    },

    /**
     * Confirma exclusão de promoção
     */
    confirmDeletePromo(promoId) {
        console.log('🗑️ confirmDeletePromo chamado com ID:', promoId);
        if (confirm('Tem certeza que deseja excluir esta promoção?')) {
            this.deletePromo(promoId);
        }
    },

    /**
     * Exclui promoção
     */
    async deletePromo(promoId) {
        console.log('❌ deletePromo chamado com ID:', promoId);
        ui.showLoading(true);
        
        try {
            await db.deletePromotion(promoId);
            ui.showToast('Promoção excluída!', 'success');
            await this.loadInitialData();
            
        } catch (error) {
            console.error('❌ Erro ao excluir:', error);
            ui.showToast('Erro ao excluir: ' + error.message, 'error');
        } finally {
            ui.showLoading(false);
        }
    },

    /**
     * Exclui story
     */
    async deleteStory(storyId) {
        console.log('❌ deleteStory chamado com ID:', storyId);
        if (!confirm('Excluir este story?')) return;

        ui.showLoading(true);
        try {
            await db.deleteStory(storyId);
            ui.showToast('Story excluído!', 'success');

            const stories = await db.getActiveStories();
            this.state.stories = stories;
            ui.renderStories(stories);

            ui.closeStoryViewer();
        } catch (error) {
            console.error('Erro ao excluir story:', error);
            ui.showToast('Erro ao excluir story', 'error');
        } finally {
            ui.showLoading(false);
        }
    },

    /**
     * Handler de publicação de promoções
     */
    async handlePublish() {
        console.log('📢 handlePublish iniciado');

        const publishForm = document.getElementById('publish-form');
        const isEditing = publishForm.dataset.mode === 'edit';
        const promoId = publishForm.dataset.promoId;

        const fileInput = document.getElementById('promo-image');
        const file = fileInput?.files[0];

        let imageUrl;
        if (isEditing && !file) {
            const promo = this.state.promotions.find(p => p.id === promoId);
            if (!promo) {
                ui.showToast('Promoção não encontrada', 'error');
                return;
            }
            imageUrl = promo.image_url;
        } else {
            if (!file) {
                ui.showToast('Adicione uma imagem', 'warning');
                return;
            }
            ui.showLoading(true);

            try {
                const compressed = await utils.compressImage(file, 1200, 0.8);
                imageUrl = await db.uploadImage(compressed, 'promotions', auth.currentUser.id);
            } catch (uploadError) {
                console.error('Erro no upload:', uploadError);
                ui.showToast('Erro ao fazer upload da imagem', 'error');
                ui.showLoading(false);
                return;
            }
        }

        const promoData = {
            imageUrl: imageUrl,
            title: document.getElementById('promo-title')?.value || '',
            description: document.getElementById('promo-description')?.value || '',
            oldPrice: parseFloat(document.getElementById('promo-old-price')?.value) || null,
            newPrice: parseFloat(document.getElementById('promo-new-price')?.value) || 0,
            isHot: document.getElementById('promo-hot')?.checked || false,
            expiresAt: document.getElementById('promo-expires')?.value || '',
            category: document.getElementById('promo-category')?.value || auth.currentUser?.profile?.business_category || ''
        };

        if (!promoData.title || !promoData.description || !promoData.newPrice || !promoData.expiresAt || !promoData.category) {
            ui.showToast('Preencha todos os campos obrigatórios', 'warning');
            ui.showLoading(false);
            return;
        }

        ui.showLoading(true);

        try {
            if (isEditing) {
                await db.updatePromotion(promoId, promoData);
                ui.showToast('Promoção atualizada!', 'success');
            } else {
                await db.createPromotion(promoData);
                ui.showToast('Promoção publicada!', 'success');
            }

            publishForm.dataset.mode = '';
            publishForm.dataset.promoId = '';
            const submitBtn = publishForm.querySelector('button[type="submit"]');
            submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Publicar Promoção';
            publishForm.reset();
            const preview = document.getElementById('image-preview');
            if (preview) preview.classList.add('hidden');

            ui.navigateTo('main');
            await this.loadInitialData();

        } catch (error) {
            console.error('❌ Erro ao publicar/atualizar promoção:', error);
            ui.showToast('Erro ao publicar: ' + error.message, 'error');
        } finally {
            ui.showLoading(false);
        }
    },

    /**
     * Curtir/descurtir promoção
     */
    async likePromo(promoId) {
        if (!auth.isAuthenticated()) {
            ui.showToast('Faça login para curtir', 'warning');
            return;
        }
        
        try {
            const result = await db.toggleLike(promoId);
            ui.updateLikeCount(promoId, result.likes_count, result.liked);
        } catch (error) {
            console.error('Erro ao curtir:', error);
            ui.showToast('Erro ao curtir', 'error');
        }
    },

    /**
     * Favoritar promoção
     */
    async toggleFavorite(promoId) {
        try {
            const result = await db.toggleFavorite(promoId);
            ui.updateFavoriteState(promoId, result.isFavorited);
            ui.showToast(result.isFavorited ? 'Adicionado aos favoritos' : 'Removido dos favoritos', 'success', 1500);
        } catch (error) {
            ui.showToast('Erro ao atualizar favoritos', 'error');
        }
    },

    /**
     * Compartilhar promoção
     */
    async sharePromo(promoId) {
        console.log('🔗 sharePromo chamado com ID:', promoId);
        
        let promo = this.state.promotions.find(p => p.id === promoId);
        
        if (!promo) {
            try {
                const { data, error } = await supabaseClient
                    .from('promotions')
                    .select('*')
                    .eq('id', promoId)
                    .maybeSingle();
                    
                if (error || !data) {
                    ui.showToast('Promoção não encontrada', 'error');
                    return;
                }
                promo = data;
            } catch (error) {
                ui.showToast('Erro ao carregar promoção', 'error');
                return;
            }
        }

        const shareText = `${promo.title} - ${promo.description} por apenas ${utils.formatCurrency(promo.new_price)} no PROMOCITY!`;
        const shareUrl = `${window.location.origin}/promo/${promoId}`;

        if (navigator.share) {
            try {
                await navigator.share({
                    title: promo.title,
                    text: shareText,
                    url: shareUrl
                });
                return;
            } catch (error) {
                if (error.name !== 'AbortError') {
                    console.error('Erro no compartilhamento nativo:', error);
                }
            }
        }

        this.showShareMenu(shareText, shareUrl, promo.image_url);
    },

    /**
     * Exibe menu de compartilhamento customizado
     */
    showShareMenu(text, url, imageUrl) {
        const menu = document.getElementById('share-menu');
        if (!menu) return;

        const newMenu = menu.cloneNode(true);
        menu.parentNode.replaceChild(newMenu, menu);
        newMenu.id = 'share-menu';

        const encodedText = encodeURIComponent(text);
        const encodedUrl = encodeURIComponent(url);

        const networks = {
            whatsapp: `https://wa.me/?text=${encodedText}%20${encodedUrl}`,
            facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
            twitter: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
            telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
            copy: () => {
                this.copyToClipboard(url);
                ui.showToast('Link copiado!', 'success');
                newMenu.classList.add('hidden');
            }
        };

        newMenu.querySelectorAll('.share-menu-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const network = btn.dataset.network;
                if (network === 'copy') {
                    networks.copy();
                } else if (networks[network]) {
                    window.open(networks[network], '_blank', 'width=600,height=400');
                    newMenu.classList.add('hidden');
                }
            });
        });

        const closeMenu = (e) => {
            if (!newMenu.contains(e.target)) {
                newMenu.classList.add('hidden');
                document.removeEventListener('click', closeMenu);
            }
        };
        setTimeout(() => {
            document.addEventListener('click', closeMenu);
        }, 100);

        newMenu.classList.remove('hidden');
    },

    /**
     * Copia texto para área de transferência
     */
    copyToClipboard(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text);
        } else {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
        }
    },

    /**
     * Visualizar stories de um autor
     */
    async viewAuthorStories(authorId) {
        const authorStories = this.state.stories.filter(s => String(s.author?.id) === String(authorId));
        if (authorStories.length > 0) {
            ui.renderStorySequence(authorStories);
        } else {
            console.warn('Nenhum story encontrado para o autor', authorId);
        }
    },

    /**
     * Logout
     */
    async logout() {
        ui.showLoading(true);
        const result = await auth.logout();
        ui.showLoading(false);

        if (result.success) {
            ui.navigateTo('login');
        } else {
            ui.showToast(result.error, 'error');
        }
    },

    /**
     * Carrega favoritos
     */
    async loadFavorites() {
        try {
            const favorites = await db.getFavorites();
            ui.renderFeed(favorites, ui.elements.favorites);
        } catch (error) {
            ui.showToast('Erro ao carregar favoritos', 'error');
        }
    },

    /**
     * Carrega perfil
     */
    async loadProfile() {
        if (auth.currentUser) {
            await auth.loadUser();
            ui.renderProfile(auth.currentUser);
        }
    },

    /**
     * Abre a tela de edição de perfil
     */
    async editProfile() {
        if (!auth.currentUser) return;

        await auth.loadUser();
        const user = auth.currentUser;

        ui.renderEditProfile(user);
        ui.navigateTo('editProfile');
    },

    /**
     * Salva as alterações do perfil
     */
    async saveProfile(updatedData) {
        if (!auth.currentUser) return;

        ui.showLoading(true);

        try {
            await db.updateUserProfile(auth.currentUser.id, updatedData);
            await auth.loadUser();

            ui.showToast('Perfil atualizado com sucesso!', 'success');
            ui.navigateTo('profile');
            this.loadProfile();

        } catch (error) {
            console.error('Erro ao salvar perfil:', error);
            ui.showToast('Erro ao salvar: ' + error.message, 'error');
        } finally {
            ui.showLoading(false);
        }
    },

    /**
     * Carrega perfil de um autor (para quando clicar no nome/foto)
     */
    async loadProfileByAuthor(authorId) {
        ui.showLoading(true);
        try {
            const authorData = await auth.loadProfileByAuthor(authorId);
            if (authorData) {
                const tempUser = {
                    id: authorData.id,
                    profile: authorData
                };
                ui.renderProfile(tempUser);
                ui.navigateTo('profile');
            } else {
                ui.showToast('Perfil não encontrado', 'error');
            }
        } catch (error) {
            console.error('Erro ao carregar perfil do autor:', error);
            ui.showToast('Erro ao carregar perfil', 'error');
        } finally {
            ui.showLoading(false);
        }
    },

    // ==================== NOVAS FUNÇÕES DO MAPA ====================

    /**
     * Abre a tela do mapa
     */
    openMap() {
        ui.navigateTo('map');
        
        // Pequeno delay para garantir que o container do mapa foi renderizado
        setTimeout(() => {
            mapManager.init();
            this.loadMapPromotions();
        }, 200);
    },

    /**
     * Carrega promoções para o mapa
     */
    async loadMapPromotions() {
        try {
            ui.showLoading(true);
            const promotions = await db.getPromotionsForMap({ limit: 50 });
            mapManager.addPromotionMarkers(promotions);
        } catch (error) {
            console.error('❌ Erro ao carregar promoções para o mapa:', error);
            ui.showToast('Erro ao carregar promoções no mapa', 'error');
        } finally {
            ui.showLoading(false);
        }
    },

    /**
     * Abre WhatsApp com a promoção
     * @param {string} phone - Número de telefone
     * @param {string} promoTitle - Título da promoção
     */
    openWhatsApp(phone, promoTitle) {
        if (!phone) {
            ui.showToast('Número de WhatsApp não disponível', 'warning');
            return;
        }
        
        let cleanNumber = phone.replace(/\D/g, '');
        
        // Adiciona código do Brasil se necessário
        if (cleanNumber.length === 10 || cleanNumber.length === 11) {
            cleanNumber = '55' + cleanNumber;
        }
        
        const message = encodeURIComponent(`Olá! Vi sua promoção "${promoTitle}" no PROMOCITY e me interessei. Ainda está disponível?`);
        const whatsappUrl = `https://wa.me/${cleanNumber}?text=${message}`;
        
        window.open(whatsappUrl, '_blank');
    },

    /**
     * Abre uma promoção específica a partir do mapa
     * @param {string} promoId - ID da promoção
     */
    openPromoFromMap(promoId) {
        ui.navigateTo('main');
        
        // Aguarda a tela principal carregar e rola até a promoção
        setTimeout(() => {
            const promoElement = document.querySelector(`[data-id="${promoId}"]`);
            if (promoElement) {
                promoElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                
                // Destaca visualmente a promoção
                promoElement.style.backgroundColor = '#f0f7ff';
                promoElement.style.transition = 'background-color 0.5s';
                
                setTimeout(() => {
                    promoElement.style.backgroundColor = '';
                }, 2000);
            } else {
                ui.showToast('Promoção não encontrada no feed', 'warning');
            }
        }, 300);
    }
};

window.app = app;

document.addEventListener('DOMContentLoaded', () => {
    app.init();
});




