import { UIAbility } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';

export default class EntryAbility extends UIAbility {
  onWindowStageCreate(stage: window.WindowStage): void {
    try {
      const mainWindow = stage.getMainWindowSync();
      mainWindow.setWindowSystemBarProperties({
        statusBarColor: '#D4ECD6',
        isStatusBarLightIcon: false,
        statusBarContentColor: '#20252D'
      });
    } catch (_) {}
    try { stage.loadContent('pages/Index'); } catch (_) {}
  }
}
