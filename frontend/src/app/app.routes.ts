import { Routes } from '@angular/router';
import { AppComponent } from './app.component';

export const routes: Routes = [
  {
    path: 'checkers',
    loadComponent: () => import('./checkers/checkers.component').then(m => m.CheckersComponent)
  },
  {
    path: 'speech-translator',
    loadComponent: () => import('./speech-translator/speech-translator.component').then(m => m.SpeechTranslatorComponent)
  },
  {
    path: 'drawing',
    loadComponent: () => import('./drawing/drawing.component').then(m => m.DrawingComponent)
  }
];
