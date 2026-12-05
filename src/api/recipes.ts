import type { Dashboard, RecipeInput } from '@/types/api'
import type { Alert, Recipe } from '@/types/domain'
import { api } from './client'

/** GET /api/recipes — highest food-cost % first. */
export function listRecipes() {
  return api.get<{ items: Recipe[] }>('/recipes')
}

export function getRecipe(id: string) {
  return api.get<Recipe>(`/recipes/${encodeURIComponent(id)}`)
}

export function createRecipe(input: RecipeInput) {
  return api.post<Recipe>('/recipes', input)
}

export function updateRecipe(id: string, input: RecipeInput) {
  return api.put<Recipe>(`/recipes/${encodeURIComponent(id)}`, input)
}

export function deleteRecipe(id: string) {
  return api.delete<void>(`/recipes/${encodeURIComponent(id)}`)
}

/** GET /api/alerts — newest first. */
export function listAlerts(range: { from?: string; to?: string } = {}) {
  return api.get<{ items: Alert[] }>('/alerts', { query: range })
}

export function getDashboard() {
  return api.get<Dashboard>('/dashboard')
}
