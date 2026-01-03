import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ConfigService } from '../core/services/config.service';
import {
  AppConfig,
  DatabaseEngine,
  InferenceEngine,
  ModelHosted,
  LogLevel,
  Hosted,
} from '../core/models/app-config.model';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss'],
})
export class SettingsComponent implements OnInit {
  configForm: FormGroup;
  config: AppConfig | null = null;
  loading = false;
  saving = false;
  successMessage: string | null = null;
  errorMessage: string | null = null;

  // Enums for template usage
  DatabaseEngine = DatabaseEngine;
  InferenceEngine = InferenceEngine;
  ModelHosted = ModelHosted;
  LogLevel = LogLevel;
  Hosted = Hosted;

  activeTab: 'app' | 'database' | 'inference' | 'embed' = 'app';

  constructor(
    private fb: FormBuilder,
    private configService: ConfigService,
  ) {
    this.configForm = this.fb.group({
      app_setting: this.fb.group({
        app_name: ['', Validators.required],
        app_author: [''],
        logging: this.fb.group({
          level: [LogLevel.INFO],
          file_path: [''],
          max_size_mb: [30],
          backup_count: [5],
          format: [''],
          console_logging: [true],
          file_logging: [true],
        }),
      }),
      database_config: this.fb.group({
        database_engine: [DatabaseEngine.POSTGRESQL],
        hosted: [Hosted.LOCALLY_HOSTED],
        postgresql_config: this.fb.group({
          database: [''],
          hostname: [''],
          port: [5432],
        }),
        chroma_config: this.fb.group({
          collection_name: [''],
          hostname: [''],
          port: [8000],
        }),
        weaviate_config: this.fb.group({
          url: [''],
          database_name: [''],
          class_name: [''],
          vector_index_name: [''],
        }),
      }),
      inference: this.fb.group({
        hosted: [ModelHosted.OPENAI_HOSTED],
        inference_engine: [InferenceEngine.OPENAI],
        inference_config: this.fb.group({
          openai: this.fb.group({
            api_base: [''],
            model: [''],
            temperature: [0.7],
            max_tokens: [4096],
            context_window: [4096],
          }),
          azure_openai: this.fb.group({
            api_base: [''],
            api_version: [''],
            model: [''],
            temperature: [0.7],
            max_tokens: [4096],
            deployment_name: [''],
            context_window: [4096],
          }),
          local: this.fb.group({
            api_base: [''],
            model: [''],
            tokenizer: [''],
            temperature: [0.7],
            max_tokens: [4096],
            context_window: [4096],
            use_gpu: [true],
          }),
          gemini: this.fb.group({
            api_base: [''],
            model: [''],
            temperature: [0.6],
            max_tokens: [4096],
            context_window: [131072],
          }),
        }),
      }),
      embed: this.fb.group({
        hosted: [ModelHosted.OPENAI_HOSTED],
        embedding_engine: [InferenceEngine.OPENAI],
        embedding_config: this.fb.group({
          azure_embedding_config: this.fb.group({
            api_base: [''],
            api_version: [''],
            model: [''],
            deployment_name: [''],
            dimension: [null],
          }),
          openai_embedding_config: this.fb.group({
            api_base: [''],
            model: [''],
            dimension: [null],
          }),
          local_embedding_config: this.fb.group({
            model: [''],
            tokenizer: [''],
            dimension: [null],
            use_gpu: [true],
          }),
          gemini_embedding_config: this.fb.group({
            api_base: [''],
            model: [''],
            dimension: [null],
          }),
        }),
      }),
    });
  }

  ngOnInit(): void {
    this.loadConfig();
  }

  loadConfig(): void {
    this.loading = true;
    this.configService.getConfig().subscribe({
      next: (config) => {
        this.config = config;
        this.configForm.patchValue(config);
        this.loading = false;
      },
      error: (err) => {
        this.errorMessage = 'Failed to load configuration.';
        this.loading = false;
        console.error('Error loading config:', err);
      },
    });
  }

  saveConfig(): void {
    if (this.configForm.invalid) {
      this.errorMessage = 'Please fix the errors in the form.';
      return;
    }

    this.saving = true;
    this.successMessage = null;
    this.errorMessage = null;

    const updatedConfig: AppConfig = this.configForm.value;

    this.configService.updateConfig(updatedConfig).subscribe({
      next: (config) => {
        this.config = config;
        this.configForm.patchValue(config);
        this.successMessage = 'Configuration saved successfully.';
        this.saving = false;
        setTimeout(() => (this.successMessage = null), 3000);
      },
      error: (err) => {
        this.errorMessage = 'Failed to save configuration.';
        this.saving = false;
        console.error('Error saving config:', err);
      },
    });
  }

  setActiveTab(tab: 'app' | 'database' | 'inference' | 'embed'): void {
    this.activeTab = tab;
  }
}
