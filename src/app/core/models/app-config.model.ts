export enum Hosted {
  LOCALLY_HOSTED = 'LOCALLY_HOSTED',
  AZURE_HOSTED = 'AZURE_HOSTED',
}

export enum ModelHosted {
  LOCALLY_HOSTED = 'LOCALLY_HOSTED',
  AZURE_HOSTED = 'AZURE_HOSTED',
  OPENAI_HOSTED = 'OPENAI_HOSTED',
  GOOGLE_HOSTED = 'GOOGLE_HOSTED',
}

export enum InferenceEngine {
  OPENAI = 'OPENAI',
  AZURE_OPENAI = 'AZURE_OPENAI',
  LOCAL = 'LOCAL',
  GEMINI = 'GEMINI',
}

export enum DatabaseEngine {
  CHROMA_DB = 'CHROMA_DB',
  POSTGRESQL = 'POSTGRESQL',
  WEAVIATE = 'WEAVIATE',
}

export enum LogLevel {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARNING = 'WARNING',
  ERROR = 'ERROR',
  CRITICAL = 'CRITICAL',
}

export interface OpenAIInferenceConfig {
  api_base: string;
  model: string;
  temperature: number;
  max_tokens: number;
  context_window: number;
}

export interface AzureOpenAIInferenceConfig {
  api_base: string;
  api_version: string;
  model: string;
  temperature: number;
  max_tokens: number;
  deployment_name: string;
  context_window: number;
}

export interface GeminiInferenceConfig {
  api_base: string;
  model: string;
  temperature: number;
  max_tokens: number;
  context_window: number;
}

export interface LocalInferenceConfig {
  api_base: string;
  model: string;
  tokenizer: string;
  temperature: number;
  max_tokens: number;
  context_window: number;
  use_gpu: boolean;
}

export interface InferenceConfig {
  openai: OpenAIInferenceConfig;
  azure_openai: AzureOpenAIInferenceConfig;
  local: LocalInferenceConfig;
  gemini: GeminiInferenceConfig;
}

export interface Inference {
  hosted: ModelHosted;
  inference_engine: InferenceEngine;
  inference_config: InferenceConfig;
}

export interface AzureEmbeddingConfig {
  api_base: string;
  api_version: string;
  model: string;
  deployment_name: string;
  dimension: number | null;
}

export interface OpenAIEmbeddingConfig {
  api_base: string;
  model: string;
  dimension: number | null;
}

export interface GeminiEmbeddingConfig {
  api_base: string;
  model: string;
  dimension: number | null;
}

export interface LocalEmbeddingConfig {
  model: string;
  tokenizer: string;
  dimension: number | null;
  use_gpu: boolean;
}

export interface EmbeddingConfig {
  azure_embedding_config: AzureEmbeddingConfig;
  openai_embedding_config: OpenAIEmbeddingConfig;
  local_embedding_config: LocalEmbeddingConfig;
  gemini_embedding_config: GeminiEmbeddingConfig;
}

export interface Embedding {
  hosted: ModelHosted;
  embedding_engine: InferenceEngine;
  embedding_config: EmbeddingConfig;
}

export interface PostgreSQLConfig {
  database: string;
  hostname: string;
  port: number;
}

export interface ChromaConfig {
  collection_name: string;
  hostname: string;
  port: number;
}

export interface WeaviateConfig {
  url: string;
  database_name: string;
  class_name: string;
  vector_index_name: string;
}

export interface DatabaseConfig {
  database_engine: DatabaseEngine;
  postgresql_config: PostgreSQLConfig;
  chroma_config: ChromaConfig;
  weaviate_config: WeaviateConfig;
  hosted: Hosted;
}

export interface LoggingConfig {
  level: LogLevel;
  file_path: string;
  max_size_mb: number;
  backup_count: number;
  format: string;
  console_logging: boolean;
  file_logging: boolean;
}

export interface AppSetting {
  app_name: string;
  app_author: string;
  logging: LoggingConfig;
}

export interface AppConfig {
  database_config: DatabaseConfig;
  app_setting: AppSetting;
  inference: Inference;
  embed: Embedding;
}
