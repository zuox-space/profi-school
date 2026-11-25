import io
path = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\src\app\tasks\[id]\page.tsx"
s = io.open(path, encoding="utf-8").read()

start_marker = '{(myApplication.status === "APPROVED" || myApplication.status === "SUBMITTED") && task.photoPolicy !== "NONE" && ('
start = s.index(start_marker)
# конец блока — строка "                  )}" перед <Thread
end_marker = "\n                  <Thread application={myApplication}"
end = s.index(end_marker, start)

new_block = '''{(myApplication.status === "APPROVED" || myApplication.status === "SUBMITTED") && task.photoPolicy !== "NONE" && (
                    <ProofUploader
                      key={myApplication.proofUrl || "no-proof"}
                      applicationId={myApplication.id}
                      proofUrl={myApplication.proofUrl}
                      required={task.photoPolicy === "REQUIRED"}
                      submitted={myApplication.status === "SUBMITTED"}
                      uploadAction={uploadProofAction}
                      submitAction={submitForReviewAction}
                    />
                  )}

'''
s = s[:start] + new_block + s[end:]

s = s.replace(
  '  withdrawAction,\n  submitForReviewAction,',
  '  withdrawAction,\n  submitForReviewAction,\n  uploadProofAction,',
)
s = s.replace('import { ExpandableText } from "@/components/ExpandableText";', 'import { ExpandableText } from "@/components/ExpandableText";\nimport { ProofUploader } from "@/components/ProofUploader";')

io.open(path, "w", encoding="utf-8", newline="\n").write(s)
print("proof block replaced")