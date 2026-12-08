<template>
  <div class="app-actions vertical-center">
    <button
      class="assistant-entry vertical-center"
      :class="{ 'is-open': appStore.assistantOpen }"
      type="button"
      :title="$t('assistant.title')"
      :aria-label="$t('assistant.title')"
      :aria-pressed="appStore.assistantOpen"
      @click="appStore.toggleAssistant()"
    >
      <i class="iconfont icon-intelligent-analysis"></i>
      <span>{{ $t('assistant.title') }}</span>
      <i class="iconfont" :class="appStore.assistantOpen ? 'icon-dock-to-right' : 'icon-indent'"></i>
    </button>

    <el-dropdown trigger="click" @command="handleCommand">
      <i class="iconfont icon-settings" :title="$t('userCenter.systemConfig.title')"></i>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item command="profile">
            <i class="iconfont icon-user"></i>
            <span>{{ $t('userCenter.name') }}</span>
          </el-dropdown-item>
          <el-dropdown-item command="language">
            <i class="iconfont icon-languages"></i>
            <span>{{ $t('userCenter.systemConfig.language') }}</span>
          </el-dropdown-item>
          <el-dropdown-item command="password">
            <i class="iconfont icon-password"></i>
            <span>{{ $t('userCenter.changePassword.title') }}</span>
          </el-dropdown-item>
          <el-dropdown-item divided command="logout">
            <i class="iconfont icon-logout"></i>
            <span>{{ $t('userCenter.logout') }}</span>
          </el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>

    <!-- 对齐参考系统「设置 系统语言」弹窗 -->
    <el-dialog v-model="langDialogVisible" title="设置 系统语言" width="420px" append-to-body>
      <el-form label-position="top">
        <el-form-item label="系统语言" required>
          <el-select v-model="langDraft" style="width: 100%">
            <el-option label="中文" value="zh-CN" />
            <el-option label="English" value="en-US" />
            <el-option label="Français" value="fr-FR" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="langDialogVisible = false">{{ $t('oper.cancel') }}</el-button>
        <el-button type="primary" @click="saveLanguage">{{ $t('oper.confirm') }}</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="profileDialogVisible" title="个人中心" width="420px" append-to-body>
      <el-form label-position="top">
        <el-form-item label="当前账号">
          <el-input :model-value="userStore.username || 'analyst_ops'" disabled />
        </el-form-item>
        <el-form-item label="所属席位">
          <el-input model-value="目标跟踪与多源融合分析席" disabled />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button type="primary" @click="profileDialogVisible = false">{{ $t('oper.confirm') }}</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="passwordDialogVisible" title="修改密码" width="420px" append-to-body>
      <el-form label-position="top">
        <el-form-item label="原密码" required>
          <el-input v-model="pwdForm.oldPwd" type="password" show-password placeholder="请输入原密码" />
        </el-form-item>
        <el-form-item label="新密码" required>
          <el-input v-model="pwdForm.newPwd" type="password" show-password placeholder="请输入新密码" />
        </el-form-item>
        <el-form-item label="确认新密码" required>
          <el-input v-model="pwdForm.confirmPwd" type="password" show-password placeholder="请再次输入新密码" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="passwordDialogVisible = false">{{ $t('oper.cancel') }}</el-button>
        <el-button type="primary" @click="savePassword">{{ $t('oper.confirm') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { appStore, userStore } from '@/store'

const langDialogVisible = ref(false)
const profileDialogVisible = ref(false)
const passwordDialogVisible = ref(false)
const langDraft = ref(appStore.lang || 'zh-CN')
const pwdForm = reactive({ oldPwd: '', newPwd: '', confirmPwd: '' })

const handleCommand = (cmd) => {
  if (cmd === 'language') {
    langDraft.value = appStore.lang || 'zh-CN'
    langDialogVisible.value = true
  } else if (cmd === 'profile') {
    profileDialogVisible.value = true
  } else if (cmd === 'password') {
    pwdForm.oldPwd = ''
    pwdForm.newPwd = ''
    pwdForm.confirmPwd = ''
    passwordDialogVisible.value = true
  } else if (cmd === 'logout') {
    ElMessage.info('当前为本地免登录演示模式，已重置会话状态')
  }
}

const saveLanguage = () => {
  appStore.switchLanguage(langDraft.value)
  langDialogVisible.value = false
  const label = { 'zh-CN': '中文', 'en-US': 'English', 'fr-FR': 'Français' }[langDraft.value] || langDraft.value
  ElMessage.success(`系统语言已切换为 ${label}`)
}

const savePassword = () => {
  if (!pwdForm.oldPwd || !pwdForm.newPwd) {
    ElMessage.warning('请填写原密码与新密码')
    return
  }
  if (pwdForm.newPwd !== pwdForm.confirmPwd) {
    ElMessage.warning('两次输入的新密码不一致')
    return
  }
  passwordDialogVisible.value = false
  ElMessage.success('密码修改成功')
}
</script>

<style scoped lang="scss">
.app-actions {
  flex-shrink: 0;
  gap: 16px;
  i {
    font-size: 20px;
    cursor: pointer;
  }
}
.assistant-entry {
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  background: transparent;
  color: var(--custom-text-color-secondary);
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  transition:
    color 0.2s,
    border-color 0.2s,
    background 0.2s;
  i {
    font-size: 16px;
  }
  i:last-child {
    font-size: 14px;
    opacity: 0.75;
  }
  &:hover {
    color: var(--custom-color-primary);
    border-color: var(--custom-color-primary);
  }
  &.is-open {
    color: var(--custom-color-primary);
    border-color: var(--custom-color-primary);
    background: var(--custom-color-primary-light-9);
  }
}
</style>
