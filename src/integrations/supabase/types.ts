export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string
          created_at: string
          description: string
          id: string
          lead_id: string
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          description: string
          id?: string
          lead_id: string
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          description?: string
          id?: string
          lead_id?: string
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          created_at: string | null
          created_by: string | null
          id: string
          is_active: boolean | null
          key_hash: string
          key_preview: string
          last_used_at: string | null
          name: string
          permissions: string[]
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          key_hash: string
          key_preview: string
          last_used_at?: string | null
          name: string
          permissions?: string[]
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          key_hash?: string
          key_preview?: string
          last_used_at?: string | null
          name?: string
          permissions?: string[]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_keys_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      automacao_agenda: {
        Row: {
          created_at: string
          enviar_em: string
          error_message: string | null
          execucao_id: string
          id: string
          mensagem_snapshot: string | null
          passo_id: string
          sent_at: string | null
          status: Database["public"]["Enums"]["automacao_agenda_status"]
          tenant_id: string
        }
        Insert: {
          created_at?: string
          enviar_em: string
          error_message?: string | null
          execucao_id: string
          id?: string
          mensagem_snapshot?: string | null
          passo_id: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["automacao_agenda_status"]
          tenant_id: string
        }
        Update: {
          created_at?: string
          enviar_em?: string
          error_message?: string | null
          execucao_id?: string
          id?: string
          mensagem_snapshot?: string | null
          passo_id?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["automacao_agenda_status"]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automacao_agenda_execucao_id_fkey"
            columns: ["execucao_id"]
            isOneToOne: false
            referencedRelation: "automacao_execucoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automacao_agenda_passo_id_fkey"
            columns: ["passo_id"]
            isOneToOne: false
            referencedRelation: "automacao_passos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automacao_agenda_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      automacao_execucoes: {
        Row: {
          automacao_id: string
          finished_at: string | null
          id: string
          lead_id: string
          motivo_cancelamento: string | null
          passo_atual: number
          started_at: string
          status: Database["public"]["Enums"]["automacao_execucao_status"]
          tenant_id: string
        }
        Insert: {
          automacao_id: string
          finished_at?: string | null
          id?: string
          lead_id: string
          motivo_cancelamento?: string | null
          passo_atual?: number
          started_at?: string
          status?: Database["public"]["Enums"]["automacao_execucao_status"]
          tenant_id: string
        }
        Update: {
          automacao_id?: string
          finished_at?: string | null
          id?: string
          lead_id?: string
          motivo_cancelamento?: string | null
          passo_atual?: number
          started_at?: string
          status?: Database["public"]["Enums"]["automacao_execucao_status"]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automacao_execucoes_automacao_id_fkey"
            columns: ["automacao_id"]
            isOneToOne: false
            referencedRelation: "automacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automacao_execucoes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automacao_execucoes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      automacao_passos: {
        Row: {
          automacao_id: string
          created_at: string
          delay_unidade: Database["public"]["Enums"]["automacao_delay_unidade"]
          delay_valor: number
          id: string
          mensagem: string
          on_no_reply: Database["public"]["Enums"]["automacao_on_no_reply"]
          on_no_reply_stage_id: string | null
          on_reply: Database["public"]["Enums"]["automacao_on_reply"]
          on_reply_stage_id: string | null
          ordem: number
        }
        Insert: {
          automacao_id: string
          created_at?: string
          delay_unidade?: Database["public"]["Enums"]["automacao_delay_unidade"]
          delay_valor?: number
          id?: string
          mensagem: string
          on_no_reply?: Database["public"]["Enums"]["automacao_on_no_reply"]
          on_no_reply_stage_id?: string | null
          on_reply?: Database["public"]["Enums"]["automacao_on_reply"]
          on_reply_stage_id?: string | null
          ordem: number
        }
        Update: {
          automacao_id?: string
          created_at?: string
          delay_unidade?: Database["public"]["Enums"]["automacao_delay_unidade"]
          delay_valor?: number
          id?: string
          mensagem?: string
          on_no_reply?: Database["public"]["Enums"]["automacao_on_no_reply"]
          on_no_reply_stage_id?: string | null
          on_reply?: Database["public"]["Enums"]["automacao_on_reply"]
          on_reply_stage_id?: string | null
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "automacao_passos_automacao_id_fkey"
            columns: ["automacao_id"]
            isOneToOne: false
            referencedRelation: "automacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automacao_passos_on_no_reply_stage_id_fkey"
            columns: ["on_no_reply_stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automacao_passos_on_reply_stage_id_fkey"
            columns: ["on_reply_stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      automacoes: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          gatilho: string
          id: string
          nome: string
          pipeline_id: string | null
          stage_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          gatilho?: string
          id?: string
          nome: string
          pipeline_id?: string | null
          stage_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          gatilho?: string
          id?: string
          nome?: string
          pipeline_id?: string | null
          stage_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automacoes_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automacoes_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automacoes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      campos_personalizados: {
        Row: {
          ativo: boolean
          chave: string
          created_at: string
          id: string
          opcoes: Json | null
          ordem: number
          rotulo: string
          tenant_id: string
          tipo: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          chave: string
          created_at?: string
          id?: string
          opcoes?: Json | null
          ordem?: number
          rotulo: string
          tenant_id: string
          tipo?: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          chave?: string
          created_at?: string
          id?: string
          opcoes?: Json | null
          ordem?: number
          rotulo?: string
          tenant_id?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campos_personalizados_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_conversas: {
        Row: {
          conexao_id: string
          created_at: string
          digitando_ate: string | null
          digitando_tipo: string | null
          id: string
          is_group: boolean
          lead_id: string | null
          nao_lidas: number
          nome_contato: string | null
          telefone: string | null
          tenant_id: string
          ultima_mensagem_em: string | null
          ultima_mensagem_preview: string | null
          updated_at: string
          wa_chat_id: string
        }
        Insert: {
          conexao_id: string
          created_at?: string
          digitando_ate?: string | null
          digitando_tipo?: string | null
          id?: string
          is_group?: boolean
          lead_id?: string | null
          nao_lidas?: number
          nome_contato?: string | null
          telefone?: string | null
          tenant_id: string
          ultima_mensagem_em?: string | null
          ultima_mensagem_preview?: string | null
          updated_at?: string
          wa_chat_id: string
        }
        Update: {
          conexao_id?: string
          created_at?: string
          digitando_ate?: string | null
          digitando_tipo?: string | null
          id?: string
          is_group?: boolean
          lead_id?: string | null
          nao_lidas?: number
          nome_contato?: string | null
          telefone?: string | null
          tenant_id?: string
          ultima_mensagem_em?: string | null
          ultima_mensagem_preview?: string | null
          updated_at?: string
          wa_chat_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_conversas_conexao_id_fkey"
            columns: ["conexao_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_conexoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_conversas_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_conversas_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_mensagens: {
        Row: {
          conteudo: string | null
          conversa_id: string
          criado_em: string
          direcao: Database["public"]["Enums"]["chat_msg_direcao"]
          enviado_por: string | null
          id: string
          lido_no_provider: boolean
          media_url: string | null
          status: Database["public"]["Enums"]["chat_msg_status"]
          tenant_id: string
          tipo: Database["public"]["Enums"]["chat_msg_tipo"]
          wa_message_id: string | null
        }
        Insert: {
          conteudo?: string | null
          conversa_id: string
          criado_em?: string
          direcao: Database["public"]["Enums"]["chat_msg_direcao"]
          enviado_por?: string | null
          id?: string
          lido_no_provider?: boolean
          media_url?: string | null
          status?: Database["public"]["Enums"]["chat_msg_status"]
          tenant_id: string
          tipo?: Database["public"]["Enums"]["chat_msg_tipo"]
          wa_message_id?: string | null
        }
        Update: {
          conteudo?: string | null
          conversa_id?: string
          criado_em?: string
          direcao?: Database["public"]["Enums"]["chat_msg_direcao"]
          enviado_por?: string | null
          id?: string
          lido_no_provider?: boolean
          media_url?: string | null
          status?: Database["public"]["Enums"]["chat_msg_status"]
          tenant_id?: string
          tipo?: Database["public"]["Enums"]["chat_msg_tipo"]
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_mensagens_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "chat_conversas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_mensagens_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          address: string | null
          city: string | null
          cnpj: string | null
          created_at: string
          email: string | null
          id: string
          logo_url: string | null
          name: string | null
          phone: string | null
          state: string | null
          tenant_id: string
          updated_at: string
          website: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          cnpj?: string | null
          created_at?: string
          email?: string | null
          id?: string
          logo_url?: string | null
          name?: string | null
          phone?: string | null
          state?: string | null
          tenant_id: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          cnpj?: string | null
          created_at?: string
          email?: string | null
          id?: string
          logo_url?: string | null
          name?: string | null
          phone?: string | null
          state?: string | null
          tenant_id?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      config_tema: {
        Row: {
          id: string
          theme: string
          updated_at: string
        }
        Insert: {
          id: string
          theme?: string
          updated_at?: string
        }
        Update: {
          id?: string
          theme?: string
          updated_at?: string
        }
        Relationships: []
      }
      config_whatsapp: {
        Row: {
          api_key: string
          base_url: string
          created_at: string
          id: string
          is_active: boolean | null
          tenant_id: string
          updated_at: string
          webhook_url: string | null
        }
        Insert: {
          api_key: string
          base_url: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          tenant_id: string
          updated_at?: string
          webhook_url?: string | null
        }
        Update: {
          api_key?: string
          base_url?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          tenant_id?: string
          updated_at?: string
          webhook_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "config_whatsapp_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      construtoras: {
        Row: {
          bairro: string | null
          cidade: string | null
          cnpj: string | null
          created_at: string
          email: string | null
          endereco: string | null
          estado: string | null
          id: string
          logo_url: string | null
          nome: string
          observacoes: string | null
          responsavel_nome: string | null
          responsavel_telefone: string | null
          telefone: string | null
          tenant_id: string
          tipo: string
          updated_at: string
          website: string | null
        }
        Insert: {
          bairro?: string | null
          cidade?: string | null
          cnpj?: string | null
          created_at?: string
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          logo_url?: string | null
          nome: string
          observacoes?: string | null
          responsavel_nome?: string | null
          responsavel_telefone?: string | null
          telefone?: string | null
          tenant_id: string
          tipo?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          bairro?: string | null
          cidade?: string | null
          cnpj?: string | null
          created_at?: string
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          logo_url?: string | null
          nome?: string
          observacoes?: string | null
          responsavel_nome?: string | null
          responsavel_telefone?: string | null
          telefone?: string | null
          tenant_id?: string
          tipo?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "construtoras_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          is_read: boolean | null
          lead_id: string
          media_type: string | null
          media_url: string | null
          message: string
          sender_type: string
          sent_by: string | null
          tenant_id: string
          whatsapp_message_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean | null
          lead_id: string
          media_type?: string | null
          media_url?: string | null
          message: string
          sender_type: string
          sent_by?: string | null
          tenant_id: string
          whatsapp_message_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean | null
          lead_id?: string
          media_type?: string | null
          media_url?: string | null
          message?: string
          sender_type?: string
          sent_by?: string | null
          tenant_id?: string
          whatsapp_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      corretor_metas: {
        Row: {
          created_at: string | null
          id: string
          meta_anual: number | null
          meta_mensal: number | null
          meta_semanal: number | null
          tenant_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          meta_anual?: number | null
          meta_mensal?: number | null
          meta_semanal?: number | null
          tenant_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          meta_anual?: number | null
          meta_mensal?: number | null
          meta_semanal?: number | null
          tenant_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "corretor_metas_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      empreendimentos: {
        Row: {
          address: string | null
          area: number | null
          bathrooms: number | null
          bedrooms: number | null
          city: string | null
          condo_fee: number | null
          construction_company: string | null
          construction_year: number | null
          construtora_id: string | null
          created_at: string
          description: string | null
          id: string
          iptu: number | null
          latitude: number | null
          location: string | null
          longitude: number | null
          media_urls: string[] | null
          name: string
          neighborhood: string | null
          parking_spaces: number | null
          photos: string[] | null
          postal_code: string | null
          price: number | null
          price_range: string | null
          responsible_agent: string | null
          state: string | null
          status: string | null
          tenant_id: string
          title: string | null
          type: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          area?: number | null
          bathrooms?: number | null
          bedrooms?: number | null
          city?: string | null
          condo_fee?: number | null
          construction_company?: string | null
          construction_year?: number | null
          construtora_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          iptu?: number | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          media_urls?: string[] | null
          name: string
          neighborhood?: string | null
          parking_spaces?: number | null
          photos?: string[] | null
          postal_code?: string | null
          price?: number | null
          price_range?: string | null
          responsible_agent?: string | null
          state?: string | null
          status?: string | null
          tenant_id: string
          title?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          area?: number | null
          bathrooms?: number | null
          bedrooms?: number | null
          city?: string | null
          condo_fee?: number | null
          construction_company?: string | null
          construction_year?: number | null
          construtora_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          iptu?: number | null
          latitude?: number | null
          location?: string | null
          longitude?: number | null
          media_urls?: string[] | null
          name?: string
          neighborhood?: string | null
          parking_spaces?: number | null
          photos?: string[] | null
          postal_code?: string | null
          price?: number | null
          price_range?: string | null
          responsible_agent?: string | null
          state?: string | null
          status?: string | null
          tenant_id?: string
          title?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "empreendimentos_construtora_id_fkey"
            columns: ["construtora_id"]
            isOneToOne: false
            referencedRelation: "construtoras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "empreendimentos_responsible_agent_fkey"
            columns: ["responsible_agent"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "empreendimentos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      formulario_documentos: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string
          formulario_id: string
          id: string
          tenant_id: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          formulario_id: string
          id?: string
          tenant_id: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          formulario_id?: string
          id?: string
          tenant_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "formulario_documentos_formulario_id_fkey"
            columns: ["formulario_id"]
            isOneToOne: false
            referencedRelation: "formularios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formulario_documentos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formulario_documentos_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      formulario_etapas: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          order_index: number
          slug: string | null
          tenant_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          order_index: number
          slug?: string | null
          tenant_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          order_index?: number
          slug?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "formulario_etapas_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      formularios: {
        Row: {
          avaliacao: string | null
          bloco: string | null
          corretor_id: string | null
          created_at: string
          created_by: string
          empreendimento_id: string | null
          empreendimento_nome: string | null
          id: string
          lead_email: string | null
          lead_id: string | null
          lead_interest: string | null
          lead_name: string
          lead_phone: string
          lead_price_range: string | null
          lead_property_type: string | null
          notes: string | null
          pis: string | null
          status: string
          tenant_id: string
          unidade: string | null
          updated_at: string
        }
        Insert: {
          avaliacao?: string | null
          bloco?: string | null
          corretor_id?: string | null
          created_at?: string
          created_by: string
          empreendimento_id?: string | null
          empreendimento_nome?: string | null
          id?: string
          lead_email?: string | null
          lead_id?: string | null
          lead_interest?: string | null
          lead_name: string
          lead_phone: string
          lead_price_range?: string | null
          lead_property_type?: string | null
          notes?: string | null
          pis?: string | null
          status?: string
          tenant_id: string
          unidade?: string | null
          updated_at?: string
        }
        Update: {
          avaliacao?: string | null
          bloco?: string | null
          corretor_id?: string | null
          created_at?: string
          created_by?: string
          empreendimento_id?: string | null
          empreendimento_nome?: string | null
          id?: string
          lead_email?: string | null
          lead_id?: string | null
          lead_interest?: string | null
          lead_name?: string
          lead_phone?: string
          lead_price_range?: string | null
          lead_property_type?: string | null
          notes?: string | null
          pis?: string | null
          status?: string
          tenant_id?: string
          unidade?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formularios_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formularios_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formularios_empreendimento_id_fkey"
            columns: ["empreendimento_id"]
            isOneToOne: false
            referencedRelation: "empreendimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formularios_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formularios_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      funil_etapas: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          order_index: number
          slug: string | null
          tenant_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          order_index: number
          slug?: string | null
          tenant_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          order_index?: number
          slug?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "funil_etapas_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_action_types: {
        Row: {
          color: string
          created_at: string
          icon: string
          id: string
          is_active: boolean
          name: string
          order_index: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          icon?: string
          id?: string
          is_active?: boolean
          name: string
          order_index?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          icon?: string
          id?: string
          is_active?: boolean
          name?: string
          order_index?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      lead_actions: {
        Row: {
          action_type_id: string | null
          assigned_to: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          duration_minutes: number
          id: string
          lead_id: string
          scheduled_at: string
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          action_type_id?: string | null
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number
          id?: string
          lead_id: string
          scheduled_at: string
          status?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          action_type_id?: string | null
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number
          id?: string
          lead_id?: string
          scheduled_at?: string
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      lead_appointments: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          lead_id: string
          location: string | null
          notes: string | null
          reminder_24h_sent: boolean
          reminder_2h_sent: boolean
          scheduled_at: string
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id: string
          location?: string | null
          notes?: string | null
          reminder_24h_sent?: boolean
          reminder_2h_sent?: boolean
          scheduled_at: string
          status?: string
          tenant_id: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id?: string
          location?: string | null
          notes?: string | null
          reminder_24h_sent?: boolean
          reminder_2h_sent?: boolean
          scheduled_at?: string
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      lead_import_batches: {
        Row: {
          cancel_requested: boolean
          created_at: string
          created_by: string | null
          duplicates_count: number
          errors_count: number
          file_name: string | null
          id: string
          invalid_count: number
          pause_requested: boolean
          processed_count: number
          resume_cursor: number
          status: string
          success_count: number
          tenant_id: string
          total_rows: number
          updated_count: number
        }
        Insert: {
          cancel_requested?: boolean
          created_at?: string
          created_by?: string | null
          duplicates_count?: number
          errors_count?: number
          file_name?: string | null
          id?: string
          invalid_count?: number
          pause_requested?: boolean
          processed_count?: number
          resume_cursor?: number
          status?: string
          success_count?: number
          tenant_id: string
          total_rows?: number
          updated_count?: number
        }
        Update: {
          cancel_requested?: boolean
          created_at?: string
          created_by?: string | null
          duplicates_count?: number
          errors_count?: number
          file_name?: string | null
          id?: string
          invalid_count?: number
          pause_requested?: boolean
          processed_count?: number
          resume_cursor?: number
          status?: string
          success_count?: number
          tenant_id?: string
          total_rows?: number
          updated_count?: number
        }
        Relationships: []
      }
      lead_tag_assignments: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          lead_id: string
          tag_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id: string
          tag_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id?: string
          tag_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_tag_assignments_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "lead_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_tags: {
        Row: {
          color: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          assigned_to: string | null
          closed_at: string | null
          created_at: string
          deal_value: number | null
          email: string | null
          id: string
          import_batch_id: string | null
          interest: string | null
          last_interaction: string | null
          name: string
          phone: string
          phone_normalized: string | null
          pipeline_id: string | null
          price_range: string | null
          property_id: string | null
          property_type: string | null
          source: string
          stage: string
          stage_id: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          closed_at?: string | null
          created_at?: string
          deal_value?: number | null
          email?: string | null
          id?: string
          import_batch_id?: string | null
          interest?: string | null
          last_interaction?: string | null
          name: string
          phone: string
          phone_normalized?: string | null
          pipeline_id?: string | null
          price_range?: string | null
          property_id?: string | null
          property_type?: string | null
          source?: string
          stage?: string
          stage_id?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          closed_at?: string | null
          created_at?: string
          deal_value?: number | null
          email?: string | null
          id?: string
          import_batch_id?: string | null
          interest?: string | null
          last_interaction?: string | null
          name?: string
          phone?: string
          phone_normalized?: string | null
          pipeline_id?: string | null
          price_range?: string | null
          property_id?: string | null
          property_type?: string | null
          source?: string
          stage?: string
          stage_id?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_import_batch_id_fkey"
            columns: ["import_batch_id"]
            isOneToOne: false
            referencedRelation: "lead_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "empreendimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_stages: {
        Row: {
          color: string
          created_at: string
          id: string
          is_lost: boolean
          is_won: boolean
          name: string
          pipeline_id: string
          sort_order: number
          tenant_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name: string
          pipeline_id: string
          sort_order?: number
          tenant_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name?: string
          pipeline_id?: string
          sort_order?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      pipelines: {
        Row: {
          created_at: string
          id: string
          is_main: boolean
          name: string
          sort_order: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_main?: boolean
          name: string
          sort_order?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_main?: boolean
          name?: string
          sort_order?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      plans: {
        Row: {
          created_at: string
          features: Json | null
          id: string
          is_active: boolean
          max_funnels: number | null
          max_leads: number | null
          max_properties: number | null
          max_users: number | null
          name: string
          price_monthly: number | null
          price_yearly: number | null
          slug: string | null
        }
        Insert: {
          created_at?: string
          features?: Json | null
          id?: string
          is_active?: boolean
          max_funnels?: number | null
          max_leads?: number | null
          max_properties?: number | null
          max_users?: number | null
          name: string
          price_monthly?: number | null
          price_yearly?: number | null
          slug?: string | null
        }
        Update: {
          created_at?: string
          features?: Json | null
          id?: string
          is_active?: boolean
          max_funnels?: number | null
          max_leads?: number | null
          max_properties?: number | null
          max_users?: number | null
          name?: string
          price_monthly?: number | null
          price_yearly?: number | null
          slug?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          is_approved: boolean | null
          must_change_password: boolean
          phone: string | null
          role: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          id: string
          is_approved?: boolean | null
          must_change_password?: boolean
          phone?: string | null
          role: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_approved?: boolean | null
          must_change_password?: boolean
          phone?: string | null
          role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      redistribution_log: {
        Row: {
          criado_em: string
          de_corretor: string | null
          id: string
          lead_id: string | null
          motivo: string
          para_corretor: string | null
          rule_id: string | null
          tenant_id: string
        }
        Insert: {
          criado_em?: string
          de_corretor?: string | null
          id?: string
          lead_id?: string | null
          motivo: string
          para_corretor?: string | null
          rule_id?: string | null
          tenant_id: string
        }
        Update: {
          criado_em?: string
          de_corretor?: string | null
          id?: string
          lead_id?: string | null
          motivo?: string
          para_corretor?: string | null
          rule_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redistribution_log_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redistribution_log_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "redistribution_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redistribution_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      redistribution_queue: {
        Row: {
          assigned_to: string | null
          enqueued_at: string
          error_message: string | null
          id: string
          lead_id: string
          previous_assigned_to: string | null
          processed_at: string | null
          rule_id: string
          status: string
          tenant_id: string
        }
        Insert: {
          assigned_to?: string | null
          enqueued_at?: string
          error_message?: string | null
          id?: string
          lead_id: string
          previous_assigned_to?: string | null
          processed_at?: string | null
          rule_id: string
          status?: string
          tenant_id: string
        }
        Update: {
          assigned_to?: string | null
          enqueued_at?: string
          error_message?: string | null
          id?: string
          lead_id?: string
          previous_assigned_to?: string | null
          processed_at?: string | null
          rule_id?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redistribution_queue_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redistribution_queue_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "redistribution_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redistribution_queue_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      redistribution_rule_recipients: {
        Row: {
          ativo: boolean
          criado_em: string
          id: string
          ordem: number
          rule_id: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          id?: string
          ordem?: number
          rule_id: string
          tenant_id: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          id?: string
          ordem?: number
          rule_id?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redistribution_rule_recipients_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "redistribution_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redistribution_rule_recipients_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      redistribution_rules: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          dias_inativo: number
          dias_semana: number[]
          id: string
          janela_fim: string
          janela_inicio: string
          last_run_at: string | null
          lote_intervalo_min: number
          lote_tamanho: number
          max_por_corretor_por_dia: number | null
          name: string
          next_recipient_index: number
          pipeline_id: string | null
          scope: string
          tenant_id: string
          timezone: string
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          dias_inativo?: number
          dias_semana?: number[]
          id?: string
          janela_fim?: string
          janela_inicio?: string
          last_run_at?: string | null
          lote_intervalo_min?: number
          lote_tamanho?: number
          max_por_corretor_por_dia?: number | null
          name: string
          next_recipient_index?: number
          pipeline_id?: string | null
          scope: string
          tenant_id: string
          timezone?: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          dias_inativo?: number
          dias_semana?: number[]
          id?: string
          janela_fim?: string
          janela_inicio?: string
          last_run_at?: string | null
          lote_intervalo_min?: number
          lote_tamanho?: number
          max_por_corretor_por_dia?: number | null
          name?: string
          next_recipient_index?: number
          pipeline_id?: string | null
          scope?: string
          tenant_id?: string
          timezone?: string
        }
        Relationships: [
          {
            foreignKeyName: "redistribution_rules_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redistribution_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_tag_rules: {
        Row: {
          action: string
          created_at: string
          created_by: string | null
          id: string
          pipeline_id: string
          stage_id: string
          tag_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          action?: string
          created_at?: string
          created_by?: string | null
          id?: string
          pipeline_id: string
          stage_id: string
          tag_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          action?: string
          created_at?: string
          created_by?: string | null
          id?: string
          pipeline_id?: string
          stage_id?: string
          tag_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stage_tag_rules_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stage_tag_rules_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stage_tag_rules_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "lead_tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stage_tag_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_members: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_members_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          address: string | null
          city: string | null
          cnpj: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          max_users: number
          name: string
          phone: string | null
          plan: string
          slug: string
          state: string | null
          updated_at: string
          website: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          cnpj?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          max_users?: number
          name: string
          phone?: string | null
          plan?: string
          slug: string
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          cnpj?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          max_users?: number
          name?: string
          phone?: string | null
          plan?: string
          slug?: string
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      user_notification_settings: {
        Row: {
          created_at: string | null
          email_daily_report: boolean | null
          email_lead_assigned: boolean | null
          email_new_lead: boolean | null
          id: string
          push_messages: boolean | null
          push_new_lead: boolean | null
          push_reminders: boolean | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          email_daily_report?: boolean | null
          email_lead_assigned?: boolean | null
          email_new_lead?: boolean | null
          id?: string
          push_messages?: boolean | null
          push_new_lead?: boolean | null
          push_reminders?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          email_daily_report?: boolean | null
          email_lead_assigned?: boolean | null
          email_new_lead?: boolean | null
          id?: string
          push_messages?: boolean | null
          push_new_lead?: boolean | null
          push_reminders?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_permissions: {
        Row: {
          created_at: string | null
          id: string
          permission: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          permission: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          permission?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      valores_campos_personalizados: {
        Row: {
          campo_chave: string
          created_at: string
          id: string
          lead_id: string
          tenant_id: string
          updated_at: string
          valor: string | null
        }
        Insert: {
          campo_chave: string
          created_at?: string
          id?: string
          lead_id: string
          tenant_id: string
          updated_at?: string
          valor?: string | null
        }
        Update: {
          campo_chave?: string
          created_at?: string
          id?: string
          lead_id?: string
          tenant_id?: string
          updated_at?: string
          valor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "valores_campos_personalizados_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "valores_campos_personalizados_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_endpoints: {
        Row: {
          created_at: string
          created_by: string | null
          events: string[]
          headers: Json | null
          id: string
          is_active: boolean
          last_triggered_at: string | null
          name: string
          secret: string
          tenant_id: string
          updated_at: string
          url: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          events?: string[]
          headers?: Json | null
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          name: string
          secret: string
          tenant_id: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          events?: string[]
          headers?: Json | null
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          name?: string
          secret?: string
          tenant_id?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_endpoints_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_logs: {
        Row: {
          api_key_id: string | null
          created_at: string | null
          error_message: string | null
          event_type: string
          id: string
          payload: Json
          response_data: Json | null
          status: string
          tenant_id: string
        }
        Insert: {
          api_key_id?: string | null
          created_at?: string | null
          error_message?: string | null
          event_type: string
          id?: string
          payload: Json
          response_data?: Json | null
          status: string
          tenant_id: string
        }
        Update: {
          api_key_id?: string | null
          created_at?: string | null
          error_message?: string | null
          event_type?: string
          id?: string
          payload?: Json
          response_data?: Json | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_logs_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_outbox: {
        Row: {
          attempts: number
          created_at: string
          dispatched_at: string | null
          event: string
          id: string
          last_error: string | null
          next_attempt_at: string
          payload: Json
          tenant_id: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          dispatched_at?: string | null
          event: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload: Json
          tenant_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          dispatched_at?: string | null
          event?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: Json
          tenant_id?: string
        }
        Relationships: []
      }
      whatsapp_conexoes: {
        Row: {
          config: Json
          created_at: string
          display_name: string
          id: string
          instance_name: string | null
          last_seen_at: string | null
          phone_number: string | null
          provider: Database["public"]["Enums"]["wa_provider"]
          qr_code: string | null
          status: Database["public"]["Enums"]["wa_status"]
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          config?: Json
          created_at?: string
          display_name: string
          id?: string
          instance_name?: string | null
          last_seen_at?: string | null
          phone_number?: string | null
          provider: Database["public"]["Enums"]["wa_provider"]
          qr_code?: string | null
          status?: Database["public"]["Enums"]["wa_status"]
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          config?: Json
          created_at?: string
          display_name?: string
          id?: string
          instance_name?: string | null
          last_seen_at?: string | null
          phone_number?: string | null
          provider?: Database["public"]["Enums"]["wa_provider"]
          qr_code?: string | null
          status?: Database["public"]["Enums"]["wa_status"]
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_conexoes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bulk_upsert_leads_import: {
        Args: { p_batch_id: string; p_rows: Json; p_tenant_id: string }
        Returns: {
          inserted: number
          updated: number
        }[]
      }
      delete_legacy_import_day: {
        Args: { p_day: string; p_tenant_id: string }
        Returns: number
      }
      get_dashboard_stats: {
        Args: {
          p_corretor_id?: string
          p_end_date?: string
          p_include_unassigned?: boolean
          p_property_type?: string
          p_source?: string
          p_stage?: string
          p_start_date?: string
          p_status?: string
          p_tenant_id: string
        }
        Returns: {
          active_leads: number
          lost_leads: number
          new_leads: number
          total_vgv: number
          won_leads: number
        }[]
      }
      get_leads_by_month: {
        Args: {
          p_corretor_id?: string
          p_months?: number
          p_source?: string
          p_tenant_id?: string
          p_year?: number
        }
        Returns: {
          ganhos: number
          month: string
          perdidos: number
          total: number
        }[]
      }
      get_legacy_import_groups: {
        Args: { p_tenant_id: string }
        Returns: {
          day: string
          total: number
        }[]
      }
      get_public_agent_info: {
        Args: { _agent_id: string }
        Returns: {
          avatar_url: string
          full_name: string
          id: string
          phone: string
        }[]
      }
      get_stage_distribution: {
        Args: {
          p_corretor_id?: string
          p_end_date?: string
          p_include_unassigned?: boolean
          p_property_type?: string
          p_source?: string
          p_start_date?: string
          p_status?: string
          p_tenant_id: string
        }
        Returns: {
          stage: string
          total: number
        }[]
      }
      get_user_tenant_ids: { Args: { _user_id: string }; Returns: string[] }
      get_vgv_leads: {
        Args: {
          p_assigned_to?: string
          p_end_date?: string
          p_limit?: number
          p_start_date?: string
          p_tenant_id: string
        }
        Returns: {
          closed_at: string
          deal_value: number
          id: string
          name: string
        }[]
      }
      get_vgv_ranking: {
        Args: {
          p_corretor_id?: string
          p_end_date?: string
          p_include_unassigned?: boolean
          p_start_date?: string
          p_tenant_id: string
        }
        Returns: {
          assigned_to: string
          total_vgv: number
          won_count: number
        }[]
      }
      has_permission: {
        Args: { _permission: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_or_manager: { Args: { _user_id: string }; Returns: boolean }
      is_correspondente: { Args: { _user_id: string }; Returns: boolean }
      is_platform_admin: { Args: { _user_id: string }; Returns: boolean }
      is_tenant_admin: {
        Args: { _tenant_id: string; _user_id: string }
        Returns: boolean
      }
      is_tenant_admin_or_manager: {
        Args: { _tenant_id: string; _user_id: string }
        Returns: boolean
      }
      normalize_phone: { Args: { phone: string }; Returns: string }
      run_redistribution: {
        Args: { p_rule_id?: string; p_tenant_id: string }
        Returns: {
          enqueued: number
          rule_id: string
        }[]
      }
      user_belongs_to_tenant: {
        Args: { _tenant_id: string; _user_id: string }
        Returns: boolean
      }
      user_tenant_role: {
        Args: { _tenant_id: string; _user_id: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "gerente" | "corretor" | "correspondente"
      automacao_agenda_status: "pendente" | "enviado" | "cancelado" | "erro"
      automacao_delay_unidade: "horas" | "dias"
      automacao_execucao_status: "ativa" | "cancelada" | "concluida"
      automacao_on_no_reply: "nada" | "mover_etapa"
      automacao_on_reply: "nada" | "cancelar" | "mover_etapa"
      chat_msg_direcao: "in" | "out"
      chat_msg_status: "pendente" | "enviado" | "entregue" | "lido" | "erro"
      chat_msg_tipo:
        | "text"
        | "image"
        | "audio"
        | "video"
        | "document"
        | "sticker"
      wa_provider: "evolution" | "zapi"
      wa_status: "disconnected" | "qr" | "connected" | "error"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "gerente", "corretor", "correspondente"],
      automacao_agenda_status: ["pendente", "enviado", "cancelado", "erro"],
      automacao_delay_unidade: ["horas", "dias"],
      automacao_execucao_status: ["ativa", "cancelada", "concluida"],
      automacao_on_no_reply: ["nada", "mover_etapa"],
      automacao_on_reply: ["nada", "cancelar", "mover_etapa"],
      chat_msg_direcao: ["in", "out"],
      chat_msg_status: ["pendente", "enviado", "entregue", "lido", "erro"],
      chat_msg_tipo: ["text", "image", "audio", "video", "document", "sticker"],
      wa_provider: ["evolution", "zapi"],
      wa_status: ["disconnected", "qr", "connected", "error"],
    },
  },
} as const
