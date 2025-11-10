import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FirebaseClient } from '../firebase.client';

@Component({
  selector: 'app-content-upload',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './content-upload.component.html',
  styleUrls: ['./content-upload.component.css']
})
export class ContentUploadComponent implements OnInit, OnDestroy {
  files: any[] = [];
  uploadingProgress?: number;
  previewUrl?: string;
  fileName?: string;
  videoDuration?: string;
  thumbnailBlob?: Blob;
  selectedFiles: string[] = [];

  private fb = new FirebaseClient();
  private unsub: any;

  ngOnInit() {
    this.unsub = this.fb.subscribeFiles(items => this.files = items);
  }

  ngOnDestroy() {
    if (this.unsub) this.unsub();
  }

  onFileChosen(event: any) {
    const file: File = event.target.files?.[0];
    if (!file) return;

    this.fileName = file.name;
    this.previewUrl = URL.createObjectURL(file);
    (this as any)._pendingFile = file;

    if (file.type.startsWith('video/')) {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.src = this.previewUrl;

      video.onloadedmetadata = () => {
        this.videoDuration = this.formatDuration(video.duration);
        video.currentTime = 1; 
      };

      video.onseeked = () => {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(blob => {
            if (blob) {
              this.thumbnailBlob = blob;
            }
          }, 'image/jpeg', 0.8);
        }
      };
    }
  }

  async upload() {
  const file: File = (this as any)._pendingFile;
  if (!file) {
    alert('Please select a file first.');
    return;
  }

  this.uploadingProgress = 0;

  try {
    await this.fb.uploadFile(
      file,
      (p: number) => (this.uploadingProgress = p),
      this.videoDuration,
      this.thumbnailBlob
    );

    this.uploadingProgress = undefined;
    this.previewUrl = undefined;
    this.fileName = undefined;
    this.videoDuration = undefined;
    this.thumbnailBlob = undefined;

    alert('✅ Video uploaded successfully!');
  } catch (e: any) {
    console.error(e);
    alert('❌ Upload failed: ' + e.message);
    this.uploadingProgress = undefined;
  }
}

  formatDuration(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return [h > 0 ? String(h).padStart(2, '0') : null, String(m).padStart(2, '0'), String(s).padStart(2, '0')]
      .filter(Boolean)
      .join(':');
  }

  toggle(f: any) {
    this.fb.updateVisibility(f.id, f.status !== 'Visible');
  }

  remove(f: any) {
    if (!confirm('Delete this file?')) return;
    this.fb.deleteFile(f.id);
  }

  selectAll(event: any) {
    const checked = event.target.checked;
    this.selectedFiles = checked ? this.files.map(f => f.id) : [];
  }

  selectFile(id: string, event: any) {
    const checked = event.target.checked;
    if (checked) {
      if (!this.selectedFiles.includes(id)) this.selectedFiles.push(id);
    } else {
      this.selectedFiles = this.selectedFiles.filter(f => f !== id);
    }
  }

  deleteSelected() {
    if (!confirm(`Delete ${this.selectedFiles.length} selected files?`)) return;
    this.selectedFiles.forEach(id => this.fb.deleteFile(id));
    this.selectedFiles = [];
  }

  toggleAllVisibility() {
    const makeVisible = confirm('Set all selected files to Visible?');
    this.selectedFiles.forEach(id => {
      const f = this.files.find(x => x.id === id);
      if (f) this.fb.updateVisibility(f.id, makeVisible);
    });
  }
}
