// storage.service.ts
import { Injectable } from "@nestjs/common";

@Injectable()
export class StorageService {
  static store: Map<string, string> = new Map();

  setItem(key: string, value: string) {
    StorageService.store.set(key, value);
  }

  getItem(key: string): string | null {
    return StorageService.store.get(key) ?? null;
  }

  removeItem(key: string) {
    StorageService.store.delete(key);
  }
}
