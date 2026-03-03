/**
 * OPERAÇÕES DE BANCO DE DADOS - PROMOCITY
 * Todas as operações CRUD utilizando Supabase
 * VERSÃO CORRIGIDA - Com sistema de likes, horário do servidor e coordenadas para mapa
 */

const db = {
    // ==================== USUÁRIOS ====================
    
    /**
     * Cria perfil de usuário na tabela 'users' após registro no Auth
     */
    async createUserProfile(userId, userData) {
        const { data, error } = await supabaseClient
            .from('users')
            .insert([{
                id: userId,
                name: userData.name,
                email: userData.email,
                phone: userData.phone,
                user_type: userData.userType,
                avatar_url: null,
                favorites: [],
                created_at: new Date().toISOString(),
                // Campos específicos para comerciante
                business_name: userData.businessName || null,
                business_address: userData.businessAddress || null,
                business_category: userData.businessCategory || null,
                business_description: null,
                business_hours: null,
                business_store_link: userData.businessStoreLink || null,
                // NOVOS: Coordenadas para o mapa
                latitude: userData.latitude ? parseFloat(userData.latitude) : null,
                longitude: userData.longitude ? parseFloat(userData.longitude) : null
            }])
            .select()
            .single();
            
        if (error) throw error;
        return data;
    },

    /**
     * Busca perfil do usuário logado
     */
    async getCurrentUser() {
        const { data: { user } } = await supabaseClient.auth.getUser();
        if (!user) return null;
        
        const { data, error } = await supabaseClient
            .from('users')
            .select('*')
            .eq('id', user.id)
            .single();
            
        if (error) throw error;
        
        // Calcular estatísticas do perfil
        const profile = { ...data };
        
        // Se for comerciante, conta promoções e total de curtidas
        if (profile.user_type === 'merchant') {
            const { count: promotionsCount, error: countError } = await supabaseClient
                .from('promotions')
                .select('*', { count: 'exact', head: true })
                .eq('author_id', user.id);
                
            if (!countError) profile.promotions_count = promotionsCount;
            
            // Soma de likes das promoções do comerciante
            const { data: likesData, error: likesError } = await supabaseClient
                .from('promotions')
                .select('likes_count')
                .eq('author_id', user.id);
                
            if (!likesError) {
                profile.total_likes = likesData.reduce((sum, p) => sum + (p.likes_count || 0), 0);
            }
        }
        
        return { ...user, profile };
    },

    /**
     * Atualiza perfil do usuário
     */
    async updateUserProfile(userId, updates) {
        // Garantir que latitude e longitude são números ou null
        if (updates.latitude !== undefined) {
            updates.latitude = updates.latitude ? parseFloat(updates.latitude) : null;
        }
        if (updates.longitude !== undefined) {
            updates.longitude = updates.longitude ? parseFloat(updates.longitude) : null;
        }

        const { data, error } = await supabaseClient
            .from('users')
            .update(updates)
            .eq('id', userId)
            .select()
            .single();
            
        if (error) throw error;
        return data;
    },

    // ==================== FUNÇÃO AUXILIAR PARA HORÁRIO DO SERVIDOR ====================
    
    /**
     * Obtém o horário atual do servidor Supabase
     * @returns {Promise<string>} ISO string do horário do servidor
     */
    async getServerTime() {
        try {
            const { data, error } = await supabaseClient.rpc('get_server_time');
            if (error) {
                console.warn('Erro ao obter horário do servidor, usando horário local:', error);
                return new Date().toISOString();
            }
            console.log('🕐 Horário do servidor:', data);
            return data;
        } catch (error) {
            console.warn('Erro na RPC, usando horário local:', error);
            return new Date().toISOString();
        }
    },

    // ==================== PROMOÇÕES ====================
    
    /**
     * Busca promoções com filtros opcionais - Usando horário do servidor com margem de segurança
     * CORRIGIDO: Agora inclui coordenadas do autor para o mapa
     */
    async getPromotions(options = {}) {
        let query = supabaseClient
            .from('promotions')
            .select(`
                *,
                author:users(
                    id, 
                    name, 
                    avatar_url, 
                    business_name, 
                    user_type, 
                    phone, 
                    business_store_link,
                    latitude,
                    longitude
                )
            `)
            .order('created_at', { ascending: false });

        // 🔥 OBTÉM O HORÁRIO DO SERVIDOR
        const serverTime = await this.getServerTime();
        
        // 🔥 CRIA UMA DATA COM MARGEM DE 2 DIAS PARA TRÁS
        const serverDate = new Date(serverTime);
        const marginDate = new Date(serverDate);
        marginDate.setDate(marginDate.getDate() - 2);
        
        console.log('🕐 Horário do servidor:', serverTime);
        console.log('📅 Data com margem:', marginDate.toISOString());

        // 🔥 FILTRO NO BANCO usando a data com margem
        query = query.gt('expires_at', marginDate.toISOString());

        // Filtro por categoria
        if (options.category) {
            query = query.eq('category', options.category);
        }

        // Filtro por busca textual
        if (options.search) {
            query = query.or(`title.ilike.%${options.search}%,description.ilike.%${options.search}%`);
        }

        // Filtro HOT
        if (options.hotOnly) {
            query = query.eq('is_hot', true);
        }

        // Paginação
        if (options.limit) {
            query = query.limit(options.limit);
        }
        
        if (options.offset) {
            query = query.range(options.offset, options.offset + (options.limit || 10) - 1);
        }

        const { data, error } = await query;
        if (error) throw error;
        
        // 🔥 FILTRO FINAL NO FRONTEND (remover as que realmente expiraram)
        const now = new Date(serverTime);
        const filteredData = data.filter(promo => {
            const expiresAt = new Date(promo.expires_at);
            return expiresAt > now;
        });
        
        console.log(`📊 Total de promoções: ${data.length} | Válidas: ${filteredData.length}`);
        return filteredData;
    },

    /**
     * Busca promoções com coordenadas para o mapa
     * NOVA FUNÇÃO: Retorna apenas promoções que têm latitude/longitude
     */
    async getPromotionsForMap(options = {}) {
        const promotions = await this.getPromotions(options);
        
        // Filtra apenas promoções que têm coordenadas
        return promotions.filter(promo => 
            promo.author && 
            promo.author.latitude && 
            promo.author.longitude
        );
    },

    /**
     * Cria nova promoção
     */
    async createPromotion(promotionData) {
        const { data: { user } } = await supabaseClient.auth.getUser();
        if (!user) throw new Error('Usuário não autenticado');

        // Verifica se é comerciante
        const { data: profile } = await supabaseClient
            .from('users')
            .select('user_type')
            .eq('id', user.id)
            .single();

        if (profile.user_type !== 'merchant') {
            throw new Error('Apenas comerciantes podem publicar promoções');
        }

        const { data, error } = await supabaseClient
            .from('promotions')
            .insert([{
                author_id: user.id,
                title: promotionData.title,
                description: promotionData.description,
                image_url: promotionData.imageUrl,
                old_price: promotionData.oldPrice,
                new_price: promotionData.newPrice,
                is_hot: promotionData.isHot || false,
                expires_at: promotionData.expiresAt,
                category: promotionData.category,
                likes_count: 0,
                created_at: new Date().toISOString()
            }])
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    /**
     * Atualiza uma promoção existente
     */
    async updatePromotion(promoId, updates) {
        console.log('✏️ [DB] Atualizando promoção ID:', promoId);
        
        const { data, error } = await supabaseClient
            .from('promotions')
            .update({
                title: updates.title,
                description: updates.description,
                image_url: updates.imageUrl,
                old_price: updates.oldPrice,
                new_price: updates.newPrice,
                is_hot: updates.isHot,
                expires_at: updates.expiresAt,
                category: updates.category
            })
            .eq('id', promoId)
            .select();

        if (error) {
            console.error('❌ [DB] Erro no updatePromotion:', error);
            throw error;
        }

        if (!data || data.length === 0) {
            throw new Error('Promoção não encontrada ou sem permissão para editar');
        }

        return data[0];
    },

    /**
     * Deleta uma promoção
     */
    async deletePromotion(promoId) {
        console.log('🗑️ [DB] Tentando deletar promoção ID:', promoId);
        
        const { data, error } = await supabaseClient
            .from('promotions')
            .delete()
            .eq('id', promoId)
            .select();

        if (error) {
            console.error('❌ [DB] Erro na exclusão:', error);
            throw error;
        }

        if (!data || data.length === 0) {
            throw new Error('Promoção não encontrada ou sem permissão');
        }

        console.log('✅ [DB] Promoção deletada com sucesso');
        return true;
    },

    // ==================== NOVO SISTEMA DE LIKES ====================
    /**
     * Curtir/descurtir promoção (1 like por usuário)
     */
    async toggleLike(promotionId) {
        const { data: { user } } = await supabaseClient.auth.getUser();
        if (!user) throw new Error('Faça login para curtir');

        // Verifica se já curtiu
        const { data: existingLike } = await supabaseClient
            .from('likes')
            .select('id')
            .eq('user_id', user.id)
            .eq('promotion_id', promotionId)
            .maybeSingle();

        if (existingLike) {
            // Remove like
            const { error: deleteError } = await supabaseClient
                .from('likes')
                .delete()
                .eq('id', existingLike.id);
            if (deleteError) throw deleteError;

            // Decrementa contador na promoção
            const { data: promo } = await supabaseClient
                .from('promotions')
                .select('likes_count')
                .eq('id', promotionId)
                .single();
            
            const newCount = Math.max((promo.likes_count || 1) - 1, 0);
            await supabaseClient
                .from('promotions')
                .update({ likes_count: newCount })
                .eq('id', promotionId);

            return { liked: false, likes_count: newCount };
        } else {
            // Adiciona like
            const { error: insertError } = await supabaseClient
                .from('likes')
                .insert({ user_id: user.id, promotion_id: promotionId });
            if (insertError) throw insertError;

            // Incrementa contador
            const { data: promo } = await supabaseClient
                .from('promotions')
                .select('likes_count')
                .eq('id', promotionId)
                .single();
            
            const newCount = (promo.likes_count || 0) + 1;
            await supabaseClient
                .from('promotions')
                .update({ likes_count: newCount })
                .eq('id', promotionId);

            return { liked: true, likes_count: newCount };
        }
    },

    /**
     * Verifica se usuário curtiu uma promoção
     */
    async hasUserLiked(promotionId) {
        const { data: { user } } = await supabaseClient.auth.getUser();
        if (!user) return false;

        const { data } = await supabaseClient
            .from('likes')
            .select('id')
            .eq('user_id', user.id)
            .eq('promotion_id', promotionId)
            .maybeSingle();

        return !!data;
    },

    /**
     * Busca contagem de likes de uma promoção
     */
    async getLikesCount(promotionId) {
        const { count, error } = await supabaseClient
            .from('likes')
            .select('*', { count: 'exact', head: true })
            .eq('promotion_id', promotionId);

        if (error) throw error;
        return count || 0;
    },

    // ==================== FAVORITOS ====================
    
    /**
     * Adiciona/remove promoção dos favoritos do usuário
     */
    async toggleFavorite(promotionId) {
        const { data: { user } } = await supabaseClient.auth.getUser();
        if (!user) throw new Error('Usuário não autenticado');

        // Busca favoritos atuais
        const { data: profile, error: fetchError } = await supabaseClient
            .from('users')
            .select('favorites')
            .eq('id', user.id)
            .single();

        if (fetchError) throw fetchError;

        let favorites = profile.favorites || [];
        const index = favorites.indexOf(promotionId);
        let isFavorited = false;

        if (index > -1) {
            favorites.splice(index, 1);
        } else {
            favorites.push(promotionId);
            isFavorited = true;
        }

        // Atualiza no banco
        const { error: updateError } = await supabaseClient
            .from('users')
            .update({ favorites })
            .eq('id', user.id);

        if (updateError) throw updateError;
        return { isFavorited, favorites };
    },

    /**
     * Busca promoções favoritas do usuário
     */
    async getFavorites() {
        const { data: { user } } = await supabaseClient.auth.getUser();
        if (!user) throw new Error('Usuário não autenticado');

        const { data: profile, error } = await supabaseClient
            .from('users')
            .select('favorites')
            .eq('id', user.id)
            .single();

        if (error) throw error;
        if (!profile.favorites || profile.favorites.length === 0) return [];

        const { data: promotions, error: promoError } = await supabaseClient
            .from('promotions')
            .select(`
                *,
                author:users(
                    id, 
                    name, 
                    avatar_url, 
                    business_name, 
                    phone, 
                    business_store_link,
                    latitude,
                    longitude
                )
            `)
            .in('id', profile.favorites)
            .order('created_at', { ascending: false });

        if (promoError) throw promoError;
        return promotions;
    },

    // ==================== STORIES ====================
    
    /**
     * Busca stories ativos (não expirados) com dados do autor - Usando horário do servidor com margem
     */
    async getActiveStories() {
        // 🔥 OBTÉM O HORÁRIO DO SERVIDOR
        const serverTime = await this.getServerTime();
        
        // 🔥 CRIA UMA DATA COM MARGEM DE 2 DIAS PARA TRÁS
        const serverDate = new Date(serverTime);
        const marginDate = new Date(serverDate);
        marginDate.setDate(marginDate.getDate() - 2);

        const { data, error } = await supabaseClient
            .from('stories')
            .select(`
                *,
                author:users(
                    id, 
                    name, 
                    avatar_url, 
                    business_name, 
                    phone, 
                    user_type, 
                    business_store_link,
                    latitude,
                    longitude
                )
            `)
            .gt('expires_at', marginDate.toISOString())
            .order('created_at', { ascending: false });

        if (error) throw error;
        
        // 🔥 FILTRO FINAL NO FRONTEND
        const now = new Date(serverTime);
        return data.filter(story => {
            const expiresAt = new Date(story.expires_at);
            return expiresAt > now;
        });
    },

    /**
     * Cria novo story com campos opcionais
     */
    async createStory(imageUrl, whatsapp = null, caption = null, expiresAt = null) {
        const { data: { user } } = await supabaseClient.auth.getUser();
        if (!user) throw new Error('Usuário não autenticado');

        const expires_at = expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

        const { data, error } = await supabaseClient
            .from('stories')
            .insert([{
                author_id: user.id,
                image_url: imageUrl,
                whatsapp: whatsapp,
                caption: caption,
                created_at: new Date().toISOString(),
                expires_at: expires_at
            }])
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    /**
     * Deleta um story
     */
    async deleteStory(storyId) {
        console.log('🗑️ [DB] Tentando deletar story ID:', storyId);
        
        const { data, error } = await supabaseClient
            .from('stories')
            .delete()
            .eq('id', storyId)
            .select();

        if (error) {
            console.error('❌ [DB] Erro ao deletar story:', error);
            throw error;
        }

        if (!data || data.length === 0) {
            throw new Error('Story não encontrado ou sem permissão');
        }

        console.log('✅ [DB] Story deletado');
        return true;
    },

    // ==================== UPLOADS ====================
    
    /**
     * Upload de imagem para Storage
     */
    async uploadImage(file, bucket, folder = '') {
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${file.name.split('.').pop()}`;
        const filePath = folder ? `${folder}/${fileName}` : fileName;

        const { data, error } = await supabaseClient
            .storage
            .from(bucket)
            .upload(filePath, file, {
                cacheControl: '3600',
                upsert: false
            });

        if (error) throw error;

        const { data: { publicUrl } } = supabaseClient
            .storage
            .from(bucket)
            .getPublicUrl(data.path);

        return publicUrl;
    },

    /**
     * Remove imagem do Storage
     */
    async deleteImage(bucket, path) {
        const { error } = await supabaseClient
            .storage
            .from(bucket)
            .remove([path]);
            
        if (error) throw error;
        return true;
    }
};

// Exportação global
window.db = db;