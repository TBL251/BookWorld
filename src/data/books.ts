export const moods = [
  { id: 'cham-lai', name: 'Chậm lại', description: 'Vài trang nhẹ cho buổi tối yên' },
  { id: 'ngam-doi', name: 'Ngẫm đời', description: 'Những phận người còn ở lại sau trang cuối' },
  { id: 'cuoi-cho-nhe', name: 'Cười cho nhẹ', description: 'Châm biếm, tò mò và một chút tinh quái' },
  { id: 'bat-tay-lam', name: 'Bắt tay làm', description: 'Đọc xong là có việc để thử ngay' },
] as const

export type MoodId = (typeof moods)[number]['id']
