import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { CartPageComponent } from './pages/cart-page.component';
import { HomePageComponent } from './pages/home-page.component';
import { LoginPageComponent } from './pages/login-page.component';
import { RegisterPageComponent } from './pages/register-page.component';

export const routes: Routes = [
  { path: 'login', component: LoginPageComponent },
  { path: 'register', component: RegisterPageComponent },
  { path: '', canMatch: [authGuard], component: HomePageComponent },
  { path: 'cart', canMatch: [authGuard], component: CartPageComponent },
  { path: '**', redirectTo: '' }
];
