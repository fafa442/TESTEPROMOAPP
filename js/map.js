/**
 * MAPA - PROMOCITY
 * Gerenciamento do mapa interativo com Leaflet
 * VERSÃO COMPLETA - Com marcadores, popups, localização do usuário e DRAWER FLUTUANTE
 */

const mapManager = {
    map: null,
    markers: [],
    userMarker: null,
    userLocation: null,
    drawer: null,

    /**
     * Inicializa o mapa
     * @param {string} containerId - ID do container do mapa (padrão: 'promo-map')
     */
    init(containerId = 'promo-map') {
        console.log('🗺️ Inicializando mapa...');
        
        const container = document.getElementById(containerId);
        if (!container) {
            console.error('❌ Container do mapa não encontrado');
            return null;
        }

        // Centro aproximado de Ivaí-PR
        const defaultCenter = [-25.0114, -50.8576];
        
        try {
            this.map = L.map(containerId).setView(defaultCenter, 13);

            // Camada base do OpenStreetMap
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
                maxZoom: 19
            }).addTo(this.map);

            console.log('✅ Mapa inicializado com sucesso');

            // Tenta pegar localização do usuário
            this.getUserLocation();

            // Adicionar botão de localização
            this.addLocateButton();

            // Inicializar o drawer da lista de promoções
            setTimeout(() => {
                this.initDrawer();
            }, 500);

            return this.map;
        } catch (error) {
            console.error('❌ Erro ao inicializar mapa:', error);
            ui.showToast('Erro ao carregar mapa', 'error');
            return null;
        }
    },

    /**
     * Tenta obter a localização do usuário
     */
    getUserLocation() {
        if (!navigator.geolocation) {
            console.log('🌍 Geolocalização não suportada pelo navegador');
            ui.showToast('Seu navegador não suporta geolocalização', 'warning');
            return;
        }

        ui.showToast('Buscando sua localização...', 'info', 2000);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                this.userLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
                
                console.log('📍 Localização do usuário:', this.userLocation);

                // Remove marcador anterior se existir
                if (this.userMarker) {
                    this.map.removeLayer(this.userMarker);
                }

                // Ícone personalizado para o usuário
                const userIcon = L.divIcon({
                    className: 'user-location',
                    html: '<div style="background-color: #4285F4; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3);"></div>',
                    iconSize: [22, 22],
                    iconAnchor: [11, 11]
                });

                this.userMarker = L.marker([this.userLocation.lat, this.userLocation.lng], {
                    icon: userIcon,
                    zIndexOffset: 1000
                }).addTo(this.map)
                  .bindPopup('Você está aqui');

                // Centraliza no usuário (com zoom um pouco maior)
                this.map.setView([this.userLocation.lat, this.userLocation.lng], 14);
                
                ui.showToast('Localização encontrada!', 'success', 1500);
            },
            (error) => {
                console.log('⚠️ Erro ao pegar localização:', error.message);
                
                let message = 'Não foi possível obter sua localização';
                if (error.code === 1) {
                    message = 'Permissão de localização negada';
                } else if (error.code === 2) {
                    message = 'Localização indisponível';
                } else if (error.code === 3) {
                    message = 'Tempo de busca excedido';
                }
                
                ui.showToast(message, 'warning', 3000);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    },

    /**
     * Adiciona botão para centralizar na localização do usuário
     */
    addLocateButton() {
        // Verifica se o botão já existe
        if (document.querySelector('.btn-locate')) return;

        const button = document.createElement('button');
        button.className = 'btn-locate';
        button.innerHTML = '<i class="fas fa-location-arrow"></i>';
        button.title = 'Centralizar na minha localização';
        
        button.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            if (this.userLocation) {
                this.map.setView([this.userLocation.lat, this.userLocation.lng], 15);
                ui.showToast('Centralizado na sua localização', 'success', 1000);
            } else {
                this.getUserLocation();
            }
        };
        
        // Adicionar ao container do mapa
        const mapContainer = document.getElementById('promo-map').parentElement;
        mapContainer.appendChild(button);
    },

    /**
     * Adiciona marcadores de promoções no mapa
     * @param {Array} promotions - Lista de promoções com coordenadas
     */
    addPromotionMarkers(promotions) {
        // Limpar marcadores antigos
        this.clearMarkers();

        if (!promotions || promotions.length === 0) {
            console.log('🗺️ Nenhuma promoção com localização para mostrar');
            ui.renderMapPromoList([]);
            return;
        }

        console.log(`🗺️ Adicionando ${promotions.length} marcadores ao mapa`);

        // Ícone personalizado para promoções
        const promoIcon = L.divIcon({
            className: 'promo-marker',
            html: '<div style="background-color: var(--primary, #4361ee); width: 36px; height: 36px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.2); display: flex; align-items: center; justify-content: center; color: white; font-size: 16px;"><i class="fas fa-tag"></i></div>',
            iconSize: [42, 42],
            iconAnchor: [21, 21],
            popupAnchor: [0, -21]
        });

        promotions.forEach(promo => {
            // Verifica se a promoção tem autor e coordenadas
            if (!promo.author || !promo.author.latitude || !promo.author.longitude) {
                console.warn('⚠️ Promoção sem coordenadas:', promo.id);
                return;
            }

            const lat = parseFloat(promo.author.latitude);
            const lng = parseFloat(promo.author.longitude);
            
            // Validar coordenadas
            if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
                console.warn('⚠️ Coordenadas inválidas:', promo.id, lat, lng);
                return;
            }

            const marker = L.marker([lat, lng], {
                icon: promoIcon
            }).addTo(this.map);

            // Criar conteúdo do popup
            const popupContent = this.createPopupContent(promo);
            
            marker.bindPopup(popupContent, {
                maxWidth: 280,
                minWidth: 200,
                className: 'promo-popup'
            });

            marker.on('click', () => {
                // Destacar na lista lateral
                this.highlightPromoInList(promo.id);
            });

            this.markers.push({
                id: promo.id,
                marker: marker,
                data: promo
            });
        });

        // Atualizar lista lateral
        ui.renderMapPromoList(promotions);
        
        // Ajustar zoom para mostrar todos os marcadores
        if (this.markers.length > 0) {
            this.fitBounds();
        }
    },

    /**
     * Cria o conteúdo HTML do popup
     * @param {Object} promo - Dados da promoção
     * @returns {string} HTML do popup
     */
    createPopupContent(promo) {
        const imageUrl = promo.image_url || '';
        const storeName = promo.author?.business_name || promo.author?.name || 'Comerciante';
        const price = utils.formatCurrency(promo.new_price);
        const phone = promo.author?.phone || '';
        
        return `
            <div class="map-popup">
                ${imageUrl ? `
                    <img src="${imageUrl}" 
                         alt="${promo.title}" 
                         onerror="this.style.display='none'">
                ` : ''}
                <h4>${promo.title}</h4>
                <div class="popup-store">${storeName}</div>
                <div class="popup-price">${price}</div>
                ${phone ? `
                    <button class="popup-whatsapp" onclick="app.openWhatsApp('${phone}', '${promo.title.replace(/'/g, "\\'")}')">
                        <i class="fab fa-whatsapp"></i> Falar no WhatsApp
                    </button>
                ` : ''}
            </div>
        `;
    },

    /**
     * Destaca uma promoção na lista (rolar até ela)
     * @param {string} promoId - ID da promoção
     */
    highlightPromoInList(promoId) {
        const item = document.querySelector(`.map-promo-item[data-promo-id="${promoId}"]`);
        if (item) {
            item.scrollIntoView({ behavior: 'smooth', block: 'center' });
            item.style.backgroundColor = '#f0f7ff';
            item.style.transition = 'background-color 0.3s';
            setTimeout(() => {
                item.style.backgroundColor = '';
            }, 1000);
        }
    },

    /**
     * Ajusta o zoom do mapa para mostrar todos os marcadores
     */
    fitBounds() {
        if (this.markers.length === 0) return;
        
        const bounds = L.latLngBounds(this.markers.map(m => m.marker.getLatLng()));
        
        // Se tiver localização do usuário, incluir no bounds
        if (this.userLocation) {
            bounds.extend([this.userLocation.lat, this.userLocation.lng]);
        }
        
        this.map.fitBounds(bounds, {
            padding: [50, 50],
            maxZoom: 15
        });
    },

    /**
     * ==========================================
     * NOVO: Inicializa o drawer da lista de promoções
     * ==========================================
     */
    initDrawer() {
        this.drawer = document.querySelector('.map-promo-list');
        if (!this.drawer) {
            console.warn('⚠️ Drawer do mapa não encontrado');
            return;
        }

        console.log('🗺️ Inicializando drawer do mapa');

        let startY = 0;
        let currentY = 0;
        let isDragging = false;
        let initialTransform = 0;

        // Touch events para arrastar
        this.drawer.addEventListener('touchstart', (e) => {
            startY = e.touches[0].clientY;
            isDragging = true;
            
            // Pega a transform atual se existir
            const transform = window.getComputedStyle(this.drawer).transform;
            if (transform !== 'none') {
                const matrix = transform.match(/matrix.*\((.+)\)/);
                if (matrix) {
                    const values = matrix[1].split(', ');
                    initialTransform = parseFloat(values[5]) || 0;
                }
            }
        }, { passive: true });

        this.drawer.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            
            currentY = e.touches[0].clientY;
            const deltaY = currentY - startY;
            
            // Permite arrastar para cima (valores negativos) e para baixo (positivos)
            if (deltaY > 0) { // Arrastando para baixo
                this.drawer.style.transform = `translateY(${deltaY}px)`;
            } else if (deltaY < -20) { // Arrastando para cima (com um pequeno threshold)
                this.drawer.style.transform = `translateY(${deltaY}px)`;
            }
        }, { passive: true });

        this.drawer.addEventListener('touchend', () => {
            if (!isDragging) return;
            
            const deltaY = currentY - startY;
            
            if (deltaY > 80) { // Arrastou o suficiente para minimizar
                this.drawer.classList.add('minimized');
                this.drawer.style.transform = '';
            } else if (deltaY < -80) { // Arrastou para cima o suficiente para expandir
                this.drawer.classList.remove('minimized');
                this.drawer.style.transform = '';
            } else {
                // Volta ao estado anterior
                this.drawer.style.transform = '';
            }
            
            isDragging = false;
            startY = 0;
            currentY = 0;
        });

        // Clique no header para minimizar/expandir
        const header = this.drawer.querySelector('h3');
        if (header) {
            header.addEventListener('click', () => {
                this.drawer.classList.toggle('minimized');
            });
        }

        // Suporte para clique em qualquer lugar próximo ao topo do drawer
        this.drawer.addEventListener('click', (e) => {
            const rect = this.drawer.getBoundingClientRect();
            const clickY = e.clientY - rect.top;
            
            // Se clicou nos primeiros 40px do drawer (área do handle)
            if (clickY < 40) {
                this.drawer.classList.toggle('minimized');
            }
        });

        // Estado inicial: minimizado por padrão
        setTimeout(() => {
            this.drawer.classList.add('minimized');
        }, 1000);
    },

    /**
     * Calcula distância entre dois pontos (fórmula de Haversine)
     * @param {number} lat1 - Latitude do ponto 1
     * @param {number} lon1 - Longitude do ponto 1
     * @param {number} lat2 - Latitude do ponto 2
     * @param {number} lon2 - Longitude do ponto 2
     * @returns {number} Distância em km
     */
    calculateDistance(lat1, lon1, lat2, lon2) {
        const R = 6371; // Raio da Terra em km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = 
            Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
            Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return Number((R * c).toFixed(1));
    },

    /**
     * Limpa todos os marcadores do mapa
     */
    clearMarkers() {
        this.markers.forEach(item => {
            if (this.map && item.marker) {
                this.map.removeLayer(item.marker);
            }
        });
        this.markers = [];
    },

    /**
     * Redimensiona o mapa (útil quando a tela muda)
     */
    resize() {
        if (this.map) {
            setTimeout(() => {
                this.map.invalidateSize();
                console.log('🗺️ Mapa redimensionado');
            }, 200);
        }
    },

    /**
     * Centraliza o mapa em uma localização específica
     * @param {number} lat - Latitude
     * @param {number} lng - Longitude
     * @param {number} zoom - Nível de zoom (padrão: 15)
     */
    centerAt(lat, lng, zoom = 15) {
        if (this.map) {
            this.map.setView([lat, lng], zoom);
        }
    },

    /**
     * Remove o mapa (limpeza)
     */
    destroy() {
        if (this.map) {
            this.map.remove();
            this.map = null;
            this.markers = [];
            this.userMarker = null;
            this.userLocation = null;
            this.drawer = null;
        }
    }
};

// Exportação global
window.mapManager = mapManager;