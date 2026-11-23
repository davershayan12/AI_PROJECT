from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    ollama_base_url: str = "http://localhost:11434"
    llm_model: str = "qwen3:1.7b"
    llm_think: bool = False

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
