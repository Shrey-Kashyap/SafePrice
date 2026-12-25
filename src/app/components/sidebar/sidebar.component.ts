import { ChangeDetectionStrategy, Component } from '@angular/core';
@Component({ selector: 'sp-sidebar', standalone: true, imports: [], templateUrl: './sidebar.component.html', styles: [':host { display: contents; }'], changeDetection: ChangeDetectionStrategy.OnPush })
export class SidebarComponent {}
